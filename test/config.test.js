import { test } from 'node:test';
import assert from 'node:assert/strict';
import { normalizeConfig, DEFAULT_CONFIG } from '../src/config.js';

test('normalizeConfig returns the defaults when called with no argument', () => {
  assert.deepEqual(normalizeConfig(), DEFAULT_CONFIG);
});

test('normalizeConfig keeps user values and coerces numeric strings', () => {
  const config = normalizeConfig({
    low_price_threshold: '0.15',
    poll_frequency: '600',
    include_vat: false,
  });
  assert.equal(config.low_price_threshold, 0.15);
  assert.equal(config.poll_frequency, 600);
  assert.equal(config.include_vat, false);
});

test('normalizeConfig falls back to the default for an invalid number', () => {
  assert.equal(
    normalizeConfig({ poll_frequency: 'abc' }).poll_frequency,
    DEFAULT_CONFIG.poll_frequency,
  );
});

test('include_vat is true unless explicitly disabled', () => {
  assert.equal(normalizeConfig({ include_vat: 'false' }).include_vat, false);
  assert.equal(normalizeConfig({ include_vat: true }).include_vat, true);
  assert.equal(normalizeConfig({}).include_vat, true);
});
