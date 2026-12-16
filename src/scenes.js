// -----------------------------------------------------------------------------
// Scene actions (manifest `scene_actions`), handled by key and registered by
// index.js with `gladys.onSceneAction`. Fields arrive resolved and validated;
// the returned object holds the declared scalar `outputs`.
//
// A scene action never fires a scene trigger (it would loop through the
// integration): the refresh publishes states only.
// -----------------------------------------------------------------------------

import { createLogger } from '@gladysassistant/integration-sdk';
import { describePrices, getFreshPrices, refreshPrices } from './devices/dynamicContract.js';
import { cheapestWindow, round } from './prices.js';
import { HOUR_MS } from './time.js';

const logger = createLogger({ name: 'scenes' });

export const SCENE_ACTIONS = {
  async refresh_prices(gladys, { config }) {
    logger.info('Scene action refresh_prices');
    const known = await refreshPrices(gladys, config);
    return {
      electricity_price: known.now ? round(known.now.price) : null,
      average_price: known.today?.average ?? null,
      gas_price: known.gas ? round(known.gas.price) : null,
    };
  },

  async find_cheapest_window(gladys, { fields, config }) {
    logger.info(
      `Scene action find_cheapest_window <- ${fields.hours} h within ${fields.within_hours} h`,
    );
    const now = new Date();
    // Reuse the prices read by the poll when they are recent enough.
    const prices = await getFreshPrices(gladys, config, HOUR_MS, now);
    const window = cheapestWindow(prices.electricity, fields.hours, fields.within_hours, now);
    if (!window) {
      return { found: false, start: '', starts_in_minutes: null, average_price: null };
    }
    const known = describePrices(prices, now);
    return {
      found: true,
      start: window.start.toISOString(),
      starts_in_minutes: Math.max(0, Math.round((window.start.getTime() - now.getTime()) / 60_000)),
      average_price: window.average,
      // The average of the day tells whether the window is worth it.
      saving_vs_now: known.now ? round(known.now.price - window.average) : null,
    };
  },
};
