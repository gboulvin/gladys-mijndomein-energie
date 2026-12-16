import { test, beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import { DEVICE_POLL_FREQUENCIES } from '@gladysassistant/integration-sdk';
import { createFakeGladys } from '@gladysassistant/integration-sdk/testing';
import {
  DEVICE_BLUEPRINTS,
  buildDiscoveredDevices,
  createPoller,
  findBlueprintByDevice,
} from '../src/devices/index.js';
import {
  PRICE_THRESHOLD_TRIGGER,
  TOMORROW_PRICES_TRIGGER,
  dynamicContract,
  resetState,
} from '../src/devices/dynamicContract.js';
import { normalizeConfig } from '../src/config.js';
import { NOW, priceEntries, stubFetch } from './helpers.js';

const config = normalizeConfig();

beforeEach(() => resetState());

test('Gladys accepts the discovery payload, with the columns it needs', async () => {
  const gladys = createFakeGladys();
  await gladys.publishDiscoveredDevices(buildDiscoveredDevices(gladys, config));
  const [device] = gladys.fake.discoveredDevices;
  assert.equal(device.features.length, 6);
  for (const feature of device.features) {
    assert.ok(feature.name.length > 0);
    assert.ok(Number.isFinite(feature.min) && Number.isFinite(feature.max));
    assert.equal(feature.read_only, true);
    assert.equal(feature.has_feedback, false);
  }
});

test('the device is polled every minute, and found back from its external id', () => {
  const gladys = createFakeGladys();
  const device = dynamicContract.buildDevice(gladys, config);
  assert.equal(device.poll_frequency, DEVICE_POLL_FREQUENCIES.EVERY_MINUTES);
  assert.equal(device.should_poll, true);
  assert.equal(findBlueprintByDevice(gladys, device), dynamicContract);
  assert.equal(DEVICE_BLUEPRINTS.length, 1);
});

test('a poll publishes the electricity and gas prices', async (t) => {
  t.mock.timers.enable({ apis: ['Date'], now: NOW });
  stubFetch(t);
  const gladys = createFakeGladys();
  await dynamicContract.onPoll(gladys, config);
  const feature = (key) => gladys.fake.lastState(dynamicContract.featureExternalId(gladys, key));
  assert.equal(feature('electricity-now'), 0.32); // 12:00 local = slot 12
  assert.equal(feature('electricity-next'), 0.33);
  assert.equal(feature('electricity-min'), 0.2);
  assert.equal(feature('electricity-max'), 0.43);
  assert.equal(feature('electricity-average'), 0.315);
  assert.equal(feature('gas-now'), 1.1);
  assert.equal(gladys.fake.connectionStatus?.connected ?? gladys.fake.connectionStatus, true);
});

test('the request asks for hourly prices of today and tomorrow, VAT as configured', async (t) => {
  const calls = stubFetch(t);
  const gladys = createFakeGladys();
  await dynamicContract.onPoll(gladys, normalizeConfig({ include_vat: false }));
  const electricity = calls.find((url) => url.searchParams.get('usageType') === '1');
  assert.equal(electricity.searchParams.get('interval'), '4');
  assert.equal(electricity.searchParams.get('inclBtw'), 'false');
  assert.ok(calls.some((url) => url.searchParams.get('usageType') === '3'));
});

test('a service failure is reported as a disconnection, then recovers', async (t) => {
  t.mock.method(globalThis, 'fetch', async () => ({ ok: false, status: 503 }));
  const gladys = createFakeGladys();
  await assert.rejects(dynamicContract.onPoll(gladys, config), /HTTP 503/);
  assert.equal(gladys.fake.connectionStatuses.at(-1).connected, false);
  globalThis.fetch.mock.restore();
  stubFetch(t);
  await dynamicContract.onPoll(gladys, config);
  assert.equal(gladys.fake.connectionStatuses.at(-1).connected, true);
});

test('the poller reads at the refresh interval of the config and retries a failure', async (t) => {
  t.mock.timers.enable({ apis: ['Date'], now: NOW });
  stubFetch(t);
  const gladys = createFakeGladys();
  const pollDevice = createPoller();
  const device = { external_id: dynamicContract.deviceExternalId(gladys) };
  const everyFive = normalizeConfig({ poll_frequency: 300 });

  assert.equal(await pollDevice(gladys, device, everyFive), true);
  for (let minute = 1; minute < 5; minute += 1) {
    t.mock.timers.tick(DEVICE_POLL_FREQUENCIES.EVERY_MINUTES);
    assert.equal(await pollDevice(gladys, device, everyFive), false, `skipped at ${minute} min`);
  }
  t.mock.timers.tick(DEVICE_POLL_FREQUENCIES.EVERY_MINUTES - 50);
  assert.equal(await pollDevice(gladys, device, everyFive), true);
  assert.equal(await pollDevice(gladys, { external_id: 'other' }, everyFive), false);

  globalThis.fetch.mock.mockImplementation(async () => {
    throw new Error('network down');
  });
  t.mock.timers.tick(300_000);
  await assert.rejects(pollDevice(gladys, device, everyFive), /network down/);
  globalThis.fetch.mock.restore();
  stubFetch(t);
  t.mock.timers.tick(DEVICE_POLL_FREQUENCIES.EVERY_MINUTES);
  assert.equal(await pollDevice(gladys, device, everyFive), true, 'not delayed by the failure');
});

test('price_threshold_crossed fires once per crossing, never on the first read', async (t) => {
  t.mock.timers.enable({ apis: ['Date'], now: NOW });
  const gladys = createFakeGladys();
  const cheapNow = normalizeConfig({ low_price_threshold: 0.3 });
  // Slot 12 (now) costs 0.32: above 0.3.
  stubFetch(t);
  await dynamicContract.onPoll(gladys, cheapNow);
  assert.equal(gladys.fake.sceneEvents.length, 0, 'the first read only learns the state');

  await dynamicContract.onPoll(gladys, cheapNow);
  assert.equal(gladys.fake.sceneEvents.length, 0, 'no transition, no event');

  // Next hour: slot 15 costs 0.35... make it cheaper via a new price list.
  globalThis.fetch.mock.restore();
  stubFetch(t, { electricity: priceEntries({ price: (h) => (h === 13 ? 0.05 : 0.34) }) });
  t.mock.timers.tick(3_600_000);
  await dynamicContract.onPoll(gladys, cheapNow);
  assert.equal(gladys.fake.sceneEvents.length, 1);
  const [event] = gladys.fake.sceneEvents;
  assert.equal(event.key, PRICE_THRESHOLD_TRIGGER);
  assert.deepEqual(event.data, { direction: 'below', price: 0.05, threshold: 0.3 });

  t.mock.timers.tick(3_600_000);
  await dynamicContract.onPoll(gladys, cheapNow);
  assert.equal(gladys.fake.sceneEvents.at(-1).data.direction, 'above');
});

test('tomorrow_prices_available fires when the prices come out, once', async (t) => {
  t.mock.timers.enable({ apis: ['Date'], now: NOW });
  const gladys = createFakeGladys();
  stubFetch(t, { electricity: priceEntries({ tomorrow: false }) });
  await dynamicContract.onPoll(gladys, config);
  assert.equal(gladys.fake.sceneEvents.length, 0, 'not out yet');

  globalThis.fetch.mock.restore();
  stubFetch(t);
  await dynamicContract.onPoll(gladys, config);
  const events = gladys.fake.sceneEvents.filter((e) => e.key === TOMORROW_PRICES_TRIGGER);
  assert.equal(events.length, 1);
  assert.deepEqual(Object.keys(events[0].data), ['average', 'lowest', 'highest']);

  await dynamicContract.onPoll(gladys, config);
  assert.equal(
    gladys.fake.sceneEvents.filter((e) => e.key === TOMORROW_PRICES_TRIGGER).length,
    1,
    'announced once',
  );
});

test('prices already out at startup are not announced', async (t) => {
  t.mock.timers.enable({ apis: ['Date'], now: NOW });
  stubFetch(t);
  const gladys = createFakeGladys();
  await dynamicContract.onPoll(gladys, config);
  assert.equal(gladys.fake.sceneEvents.length, 0);
});

test('the test_connection action reports the current price', async (t) => {
  t.mock.timers.enable({ apis: ['Date'], now: NOW });
  stubFetch(t);
  const gladys = createFakeGladys();
  const message = await dynamicContract.actions.test_connection(gladys, { config });
  assert.match(message.en, /0\.3200 €\/kWh/);
  for (const lang of ['en', 'fr', 'de', 'es']) assert.ok(message[lang]);
});
