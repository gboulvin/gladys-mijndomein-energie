// -----------------------------------------------------------------------------
// Integration configuration, filled in by the user in Gladys from the
// `config_schema` of `gladys-assistant-integration.json`. This module provides
// the defaults and normalizes what the SDK delivers, so the rest of the code
// never deals with `undefined` or numbers sent as strings by a form.
// -----------------------------------------------------------------------------

// MUST stay consistent with the `default` values of the manifest `config_schema`.
export const DEFAULT_CONFIG = {
  // Prices as billed (VAT included) or the raw market price.
  include_vat: true,
  // The price (€/kWh) under which electricity counts as cheap: drives the
  // `price_threshold_crossed` scene trigger.
  low_price_threshold: 0.1,
  // Seconds between two reads of the price service. Gladys polls at most once
  // a minute: slower intervals are applied by skipping polls (see createPoller).
  poll_frequency: 900,
};

/**
 * Merge the user config with the defaults.
 * @param {Record<string, unknown>} raw config returned by the SDK
 */
export function normalizeConfig(raw = {}) {
  const number = (key) => {
    const value = Number(raw[key] ?? DEFAULT_CONFIG[key]);
    return Number.isFinite(value) ? value : DEFAULT_CONFIG[key];
  };
  return {
    include_vat:
      raw.include_vat === undefined
        ? DEFAULT_CONFIG.include_vat
        : raw.include_vat !== false && raw.include_vat !== 'false',
    low_price_threshold: number('low_price_threshold'),
    poll_frequency: number('poll_frequency'),
  };
}
