// -----------------------------------------------------------------------------
// Price source. Mijndomein Energie dynamic contracts are priced on the hourly
// market prices published by EnergyZero (this is also how the Home Assistant
// integration gets them). The endpoint is public: no account, no API key.
//
// Prices are in euro per kWh (electricity) and per m³ (gas).
// -----------------------------------------------------------------------------

import { localMidnight } from './time.js';

export const API_URL = 'https://api.energyzero.nl/v1/energyprices';

// `usageType` of the API.
const USAGE = { electricity: 1, gas: 3 };
// `interval` 4 = one price per hour.
const HOURLY = 4;
const REQUEST_TIMEOUT_MS = 10_000;

async function fetchUsage(usageType, from, till, includeVat) {
  const url = new URL(API_URL);
  url.searchParams.set('fromDate', from.toISOString());
  url.searchParams.set('tillDate', till.toISOString());
  url.searchParams.set('interval', String(HOURLY));
  url.searchParams.set('usageType', String(usageType));
  url.searchParams.set('inclBtw', String(includeVat));

  const response = await fetch(url, {
    headers: { Accept: 'application/json', 'User-Agent': 'gladys-integration' },
    signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
  });
  if (!response.ok) {
    throw new Error(`Price service answered HTTP ${response.status}`);
  }
  const body = await response.json();
  if (!Array.isArray(body?.Prices)) {
    throw new Error('Unexpected answer from the price service');
  }
  return body.Prices.map((entry) => ({
    start: new Date(entry.readingDate),
    price: Number(entry.price),
  }))
    .filter((slot) => !Number.isNaN(slot.start.getTime()) && Number.isFinite(slot.price))
    .sort((a, b) => a.start - b.start);
}

/**
 * Fetch the hourly prices from the start of today (Amsterdam) to the end of
 * tomorrow. Tomorrow's prices come out in the afternoon: before that, only
 * today's are returned.
 *
 * @returns {Promise<{ electricity: {start: Date, price: number}[], gas: {start: Date, price: number}[] }>}
 */
export async function fetchPrices(config, now = new Date()) {
  const from = localMidnight(now, 0);
  const till = new Date(localMidnight(now, 2).getTime() - 1);
  const [electricity, gas] = await Promise.all([
    fetchUsage(USAGE.electricity, from, till, config.include_vat),
    fetchUsage(USAGE.gas, from, till, config.include_vat),
  ]);
  return { electricity, gas };
}
