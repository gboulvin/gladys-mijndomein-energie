import { test, beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { createFakeGladys } from '@gladysassistant/integration-sdk/testing';
import { SCENE_ACTIONS } from '../src/scenes.js';
import { resetState } from '../src/devices/dynamicContract.js';
import { normalizeConfig } from '../src/config.js';
import { NOW, priceEntries, stubFetch } from './helpers.js';

const manifest = JSON.parse(
  await readFile(new URL('../gladys-assistant-integration.json', import.meta.url), 'utf8'),
);
const config = normalizeConfig();
const declared = (key) => manifest.scene_actions.find((a) => a.key === key);

beforeEach(() => resetState());

test('refresh_prices returns the declared outputs and fires no event', async (t) => {
  t.mock.timers.enable({ apis: ['Date'], now: NOW });
  stubFetch(t);
  const gladys = createFakeGladys();
  const outputs = await SCENE_ACTIONS.refresh_prices(gladys, { fields: {}, config });
  assert.deepEqual(outputs, { electricity_price: 0.32, average_price: 0.315, gas_price: 1.1 });
  for (const key of Object.keys(outputs)) {
    assert.ok(declared('refresh_prices').outputs.some((o) => o.key === key));
  }
  assert.equal(gladys.fake.sceneEvents.length, 0, 'an action never fires a trigger');
  assert.ok(gladys.fake.states.length > 0, 'the states are published');
});

test('find_cheapest_window returns the cheapest run, through the fake Gladys', async (t) => {
  t.mock.timers.enable({ apis: ['Date'], now: NOW });
  stubFetch(t, {
    electricity: priceEntries({ price: (h) => (h === 18 || h === 19 ? 0.02 : 0.3) }),
  });
  const gladys = createFakeGladys();
  gladys.onSceneAction('find_cheapest_window', (fields) =>
    SCENE_ACTIONS.find_cheapest_window(gladys, { fields, config }),
  );
  const ack = await gladys.fake.sceneAction('find_cheapest_window', { hours: 2, within_hours: 24 });
  assert.equal(ack.success, true);
  assert.equal(ack.data.outputs.found, true);
  assert.equal(ack.data.outputs.start, '2026-06-10T16:00:00.000Z'); // slot 18 = 18:00 local
  assert.equal(ack.data.outputs.starts_in_minutes, 340);
  assert.equal(ack.data.outputs.average_price, 0.02);
  assert.equal(ack.data.outputs.saving_vs_now, 0.28);
  for (const key of Object.keys(ack.data.outputs)) {
    assert.ok(
      declared('find_cheapest_window').outputs.some((o) => o.key === key),
      key,
    );
  }
});

test('find_cheapest_window says so when no run fits', async (t) => {
  t.mock.timers.enable({ apis: ['Date'], now: NOW });
  stubFetch(t, { electricity: priceEntries({ tomorrow: false }) });
  const outputs = await SCENE_ACTIONS.find_cheapest_window(createFakeGladys(), {
    fields: { hours: 14, within_hours: 24 },
    config,
  });
  assert.equal(outputs.found, false);
});

test('the fields of the actions carry defaults and bounds', () => {
  const fields = declared('find_cheapest_window').fields;
  assert.deepEqual(
    fields.map((f) => [f.key, f.default, f.min, f.max]),
    [
      ['hours', 2, 1, 12],
      ['within_hours', 24, 1, 36],
    ],
  );
});
