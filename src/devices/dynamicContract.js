// -----------------------------------------------------------------------------
// Device type: DYNAMIC CONTRACT
// One read-only device carrying the hourly prices of a Mijndomein Energie
// dynamic contract: electricity now / next hour / today's average, cheapest and
// most expensive hour, and the gas price now.
//
// Prices are refreshed by polling. Each refresh publishes the states, and the
// poll (never a received action: a scene bound to the trigger would loop) also
// fires the scene triggers when something HAPPENED: the price crossed the
// threshold of the user, or tomorrow's prices came out.
// -----------------------------------------------------------------------------

import {
  createLogger,
  DEVICE_FEATURE_CATEGORIES,
  DEVICE_FEATURE_TYPES,
  DEVICE_FEATURE_UNITS,
  DEVICE_POLL_FREQUENCIES,
} from '@gladysassistant/integration-sdk';
import { fetchPrices } from '../energyzero.js';
import { currentSlot, nextSlot, round, slotsOfDay, summarize } from '../prices.js';
import { localDateKey, localMidnight } from '../time.js';
import { text } from '../i18n.js';

const DEVICE_TYPE = 'dynamic-contract';
const logger = createLogger({ name: DEVICE_TYPE });

// The contract of the user is one per account: a stable platform id is enough.
// It is part of every external id: never change it.
const PLATFORM_DEVICE_ID = 'mijndomein-dynamic';

// Feature keys: forever, Gladys stores history and scenes on them.
const FEATURE = {
  ELECTRICITY_NOW: 'electricity-now',
  ELECTRICITY_NEXT: 'electricity-next',
  ELECTRICITY_AVERAGE: 'electricity-average',
  ELECTRICITY_MIN: 'electricity-min',
  ELECTRICITY_MAX: 'electricity-max',
  GAS_NOW: 'gas-now',
};

const FEATURES = [
  { key: FEATURE.ELECTRICITY_NOW, name: 'Electricity price now (€/kWh)' },
  { key: FEATURE.ELECTRICITY_NEXT, name: 'Electricity price next hour (€/kWh)' },
  { key: FEATURE.ELECTRICITY_AVERAGE, name: 'Electricity average price today (€/kWh)' },
  { key: FEATURE.ELECTRICITY_MIN, name: 'Electricity lowest price today (€/kWh)' },
  { key: FEATURE.ELECTRICITY_MAX, name: 'Electricity highest price today (€/kWh)' },
  { key: FEATURE.GAS_NOW, name: 'Gas price now (€/m³)' },
];

// Scene trigger keys, as declared in the manifest. Keys are forever.
export const PRICE_THRESHOLD_TRIGGER = 'price_threshold_crossed';
export const TOMORROW_PRICES_TRIGGER = 'tomorrow_prices_available';

// Latest prices read, shared by the poll, the widget and the scene actions.
const snapshot = { prices: null, fetchedAt: 0 };
// Memory of the trigger conditions: a trigger fires on a TRANSITION only.
const memory = { belowThreshold: undefined, announcedDate: undefined };
// Last connection status sent to Gladys, to report changes only.
let reportedOnline;

/** The last prices read, or null before the first successful read. */
export function getSnapshot() {
  return snapshot.prices;
}

/** The last prices, read again when older than `maxAgeMs`. */
export async function getFreshPrices(gladys, config, maxAgeMs, now = new Date()) {
  if (!snapshot.prices || now.getTime() - snapshot.fetchedAt > maxAgeMs) {
    await refreshPrices(gladys, config, now);
  }
  return snapshot.prices;
}

/** Forget everything (tests). */
export function resetState() {
  snapshot.prices = null;
  snapshot.fetchedAt = 0;
  memory.belowThreshold = undefined;
  memory.announcedDate = undefined;
  reportedOnline = undefined;
}

function ids(gladys) {
  return gladys.externalIds(DEVICE_TYPE, PLATFORM_DEVICE_ID);
}

/** What is known right now, derived from a price snapshot. */
export function describePrices(prices, now) {
  const now_ = currentSlot(prices.electricity, now);
  const next = nextSlot(prices.electricity, now);
  const today = summarize(slotsOfDay(prices.electricity, now, 0));
  const tomorrow = summarize(slotsOfDay(prices.electricity, now, 1));
  const gas = currentSlot(prices.gas, now);
  return { now: now_, next, today, tomorrow, gas };
}

/**
 * Read the prices and publish them as device states. Does NOT fire triggers.
 * Reports the connection status of the cloud service when it changes.
 */
export async function refreshPrices(gladys, config, now = new Date()) {
  let prices;
  try {
    prices = await fetchPrices(config, now);
  } catch (err) {
    if (reportedOnline !== false) {
      reportedOnline = false;
      await gladys
        .setConnectionStatus(
          false,
          text(
            'The price service cannot be reached.',
            'Le service de prix est injoignable.',
            'Der Preisdienst ist nicht erreichbar.',
            'No se puede acceder al servicio de precios.',
          ),
        )
        .catch(() => {});
    }
    throw err;
  }
  snapshot.prices = prices;
  snapshot.fetchedAt = now.getTime();
  if (reportedOnline !== true) {
    reportedOnline = true;
    await gladys.setConnectionStatus(true).catch(() => {});
  }

  const known = describePrices(prices, now);
  const device = ids(gladys);
  const values = [
    [FEATURE.ELECTRICITY_NOW, known.now?.price],
    [FEATURE.ELECTRICITY_NEXT, known.next?.price],
    [FEATURE.ELECTRICITY_AVERAGE, known.today?.average],
    [FEATURE.ELECTRICITY_MIN, known.today?.min.price],
    [FEATURE.ELECTRICITY_MAX, known.today?.max.price],
    [FEATURE.GAS_NOW, known.gas?.price],
  ];
  // A value the service does not know (no gas price yet) is skipped, never
  // published as 0.
  const states = values
    .filter(([, value]) => value !== undefined)
    .map(([key, value]) => ({
      device_feature_external_id: device.feature(key),
      state: round(value),
    }));
  await gladys.publishChangedStates(states, { heartbeat: 30 * 60 * 1000 });
  return known;
}

/** Fire the triggers whose condition changed since the previous poll. */
async function fireTriggers(gladys, config, known, now) {
  if (known.now) {
    const below = known.now.price < config.low_price_threshold;
    if (memory.belowThreshold !== undefined && below !== memory.belowThreshold) {
      await gladys.publishSceneEvent(PRICE_THRESHOLD_TRIGGER, {
        direction: below ? 'below' : 'above',
        price: round(known.now.price),
        threshold: config.low_price_threshold,
      });
    }
    memory.belowThreshold = below;
  }

  // Tomorrow's prices come out in the afternoon: announce them once per day.
  const tomorrowKey = localDateKey(localMidnight(now, 1));
  if (known.tomorrow) {
    // After a restart, prices already out are not "new": remember, do not announce.
    if (memory.announcedDate !== undefined && memory.announcedDate !== tomorrowKey) {
      await gladys.publishSceneEvent(TOMORROW_PRICES_TRIGGER, {
        average: known.tomorrow.average,
        lowest: round(known.tomorrow.min.price),
        highest: round(known.tomorrow.max.price),
      });
    }
    memory.announcedDate = tomorrowKey;
  } else if (memory.announcedDate === undefined) {
    // Seen before the prices came out: the ones that follow ARE new.
    memory.announcedDate = 'pending';
  }
}

export const dynamicContract = {
  key: DEVICE_TYPE,

  // Scene triggers this device fires (checked against the manifest by the tests).
  sceneTriggers: [PRICE_THRESHOLD_TRIGGER, TOMORROW_PRICES_TRIGGER],

  deviceExternalId(gladys) {
    return ids(gladys).device;
  },

  featureExternalId(gladys, key) {
    return ids(gladys).feature(key);
  },

  buildDevice(gladys) {
    const device = ids(gladys);
    return {
      name: 'Mijndomein Energie',
      external_id: device.device,
      // Gladys polls once a minute at most; the refresh interval of the user is
      // applied by createPoller (src/devices/index.js).
      should_poll: true,
      poll_frequency: DEVICE_POLL_FREQUENCIES.EVERY_MINUTES,
      features: FEATURES.map(({ key, name }) => ({
        name,
        external_id: device.feature(key),
        // No price category exists in Gladys: a plain decimal sensor in euro.
        category: DEVICE_FEATURE_CATEGORIES.UNKNOWN,
        type: DEVICE_FEATURE_TYPES.SENSOR.DECIMAL,
        unit: DEVICE_FEATURE_UNITS.EURO,
        min: -10,
        max: 10,
        read_only: true,
        has_feedback: false,
        keep_history: true,
      })),
    };
  },

  // Manifest actions (buttons of the Configuration screen).
  actions: {
    async test_connection(gladys, { config }) {
      logger.info('Action test_connection -> live request to the price service');
      const known = await refreshPrices(gladys, config);
      if (!known.now) {
        return text(
          'The service answers but has no price for this hour.',
          "Le service répond mais n'a pas de prix pour cette heure.",
          'Der Dienst antwortet, hat aber keinen Preis für diese Stunde.',
          'El servicio responde pero no tiene precio para esta hora.',
        );
      }
      const price = known.now.price.toFixed(4);
      return text(
        `Connection OK: electricity costs ${price} €/kWh right now.`,
        `Connexion OK : l'électricité coûte ${price} €/kWh actuellement.`,
        `Verbindung OK: Strom kostet derzeit ${price} €/kWh.`,
        `Conexión OK: la electricidad cuesta ${price} €/kWh ahora.`,
      );
    },
  },

  async onPoll(gladys, config) {
    const now = new Date();
    const known = await refreshPrices(gladys, config, now);
    logger.info(`Prices read: electricity now ${known.now?.price ?? 'unknown'} €/kWh`);
    await fireTriggers(gladys, config, known, now);
  },
};
