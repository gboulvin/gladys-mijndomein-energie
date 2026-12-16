import { test, beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import { validateWidgetContent } from '@gladysassistant/integration-sdk';
import { createFakeGladys } from '@gladysassistant/integration-sdk/testing';
import { ENERGY_PRICES_WIDGET, WIDGETS, refreshWidgets } from '../src/widgets.js';
import { buildDiscoveredDevices } from '../src/devices/index.js';
import { resetState } from '../src/devices/dynamicContract.js';
import { normalizeConfig } from '../src/config.js';
import { NOW, stubFetch } from './helpers.js';

const config = normalizeConfig();
const widget = WIDGETS[ENERGY_PRICES_WIDGET];
const getContent = (gladys) => widget.get(gladys, { settings: {}, language: 'en', config });

beforeEach(() => resetState());

test('the energy_prices content is rendered exactly as sent', async (t) => {
  t.mock.timers.enable({ apis: ['Date'], now: NOW });
  stubFetch(t);
  const gladys = createFakeGladys();
  const content = await getContent(gladys);
  assert.deepEqual(validateWidgetContent(content), []);
  const chart = content.components.find((c) => c.type === 'chart');
  assert.equal(chart.series[0].points.length, 48);
  const status = content.components.find((c) => c.type === 'status');
  assert.match(status.items[0].value, /\d\d?:\d\d.* · 0\.200 €/);
});

test('the live tiles reference features the integration publishes', async (t) => {
  t.mock.timers.enable({ apis: ['Date'], now: NOW });
  stubFetch(t);
  const gladys = createFakeGladys();
  const featureIds = new Set(
    buildDiscoveredDevices(gladys, config).flatMap((d) => d.features.map((f) => f.external_id)),
  );
  const tiles = (await getContent(gladys)).components.filter((c) => c.device_feature);
  assert.equal(tiles.length, 3);
  for (const tile of tiles) assert.ok(featureIds.has(tile.device_feature), tile.device_feature);
});

test('the content stays valid, and says so, when the service is down', async (t) => {
  t.mock.method(globalThis, 'fetch', async () => {
    throw new Error('offline');
  });
  const content = await getContent(createFakeGladys());
  assert.deepEqual(validateWidgetContent(content), []);
  assert.equal(content.components.find((c) => c.type === 'status').items[0].color, 'danger');
});

test('the refresh button reads the prices again and answers a short toast', async (t) => {
  t.mock.timers.enable({ apis: ['Date'], now: NOW });
  stubFetch(t);
  const gladys = createFakeGladys();
  const content = await getContent(gladys);
  const button = content.components.find((c) => c.type === 'button');
  const toast = await widget.action(gladys, { actionKey: button.action.key, params: {}, config });
  assert.ok(toast.en.length <= 200);
  assert.ok(gladys.fake.states.length > 0);
});

test('an unknown widget action fails, so the user sees the error', async () => {
  await assert.rejects(
    widget.action(createFakeGladys(), { actionKey: 'nope', params: {}, config }),
    /Unknown widget action/,
  );
});

test('refreshWidgets nudges every widget', () => {
  const gladys = createFakeGladys();
  refreshWidgets(gladys);
  assert.deepEqual(gladys.fake.widgetRefreshes, Object.keys(WIDGETS));
});
