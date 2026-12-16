// Shared fixtures: a day of hourly prices, and a fetch stub for the price service.

// 2026-06-10 is in summer time: Amsterdam = UTC+2, so the local day starts at
// 2026-06-09T22:00:00Z.
export const NOW = new Date('2026-06-10T10:20:00Z'); // 12:20 in Amsterdam

const DAY_START = Date.parse('2026-06-09T22:00:00Z');

/** Hourly entries in the format of the service: 24 for today, 24 for tomorrow. */
export function priceEntries({ tomorrow = true, price = (hour) => 0.2 + hour / 100 } = {}) {
  const entries = [];
  const days = tomorrow ? 2 : 1;
  for (let i = 0; i < 24 * days; i += 1) {
    entries.push({
      readingDate: new Date(DAY_START + i * 3_600_000).toISOString(),
      price: price(i),
    });
  }
  return entries;
}

/** Stub `fetch`: electricity (usageType 1) and gas (usageType 3) answers. */
export function stubFetch(
  t,
  { electricity = priceEntries(), gas = priceEntries({ price: () => 1.1 }) } = {},
) {
  const calls = [];
  t.mock.method(globalThis, 'fetch', async (url) => {
    calls.push(new URL(url));
    const usage = new URL(url).searchParams.get('usageType');
    return {
      ok: true,
      status: 200,
      json: async () => ({ Prices: usage === '1' ? electricity : gas }),
    };
  });
  return calls;
}
