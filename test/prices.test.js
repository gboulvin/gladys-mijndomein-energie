import { test } from 'node:test';
import assert from 'node:assert/strict';
import { cheapestWindow, currentSlot, nextSlot, slotsOfDay, summarize } from '../src/prices.js';
import { localDateKey, localMidnight } from '../src/time.js';
import { NOW, priceEntries } from './helpers.js';

const slots = priceEntries().map((e) => ({ start: new Date(e.readingDate), price: e.price }));

test('the local day follows Amsterdam, including the clock changes', () => {
  assert.equal(localMidnight(NOW).toISOString(), '2026-06-09T22:00:00.000Z');
  assert.equal(localDateKey(new Date('2026-06-09T22:30:00Z')), '2026-06-10');
  // Winter time: UTC+1.
  assert.equal(
    localMidnight(new Date('2026-12-16T12:00:00Z')).toISOString(),
    '2026-12-15T23:00:00.000Z',
  );
  // 2026-03-29 has 23 hours: the next midnight is only 23 h later.
  const spring = new Date('2026-03-29T10:00:00Z');
  assert.equal(localMidnight(spring, 1) - localMidnight(spring, 0), 23 * 3_600_000);
});

test('currentSlot and nextSlot pick the hour running now and the following one', () => {
  assert.equal(currentSlot(slots, NOW).price, 0.2 + 12 / 100);
  assert.equal(nextSlot(slots, NOW).price, 0.2 + 13 / 100);
  assert.equal(currentSlot([], NOW), undefined);
});

test('slotsOfDay splits today and tomorrow', () => {
  assert.equal(slotsOfDay(slots, NOW, 0).length, 24);
  assert.equal(slotsOfDay(slots, NOW, 1).length, 24);
  assert.equal(slotsOfDay(slots, NOW, 2).length, 0);
});

test('summarize gives the average, the cheapest and the priciest hour', () => {
  const day = summarize(slotsOfDay(slots, NOW, 0));
  assert.equal(day.min.price, 0.2);
  assert.equal(day.max.price, 0.2 + 23 / 100);
  assert.equal(day.average, 0.315);
  assert.equal(summarize([]), null);
});

test('cheapestWindow finds the cheapest run of consecutive hours', () => {
  const dip = priceEntries({ price: (h) => (h === 30 || h === 31 ? 0.01 : 0.3) }).map((e) => ({
    start: new Date(e.readingDate),
    price: e.price,
  }));
  const window = cheapestWindow(dip, 2, 24, NOW);
  assert.equal(window.start.toISOString(), '2026-06-11T04:00:00.000Z');
  assert.equal(window.average, 0.01);
  assert.equal(window.end - window.start, 2 * 3_600_000);
});

test('cheapestWindow only starts inside the horizon, and needs complete runs', () => {
  const dip = priceEntries({ price: (h) => (h === 30 ? 0.01 : 0.3) }).map((e) => ({
    start: new Date(e.readingDate),
    price: e.price,
  }));
  // The dip starts 18 h from now: out of a 6 h horizon.
  assert.equal(cheapestWindow(dip, 1, 6, NOW).average, 0.3);
  // Known prices end at 24 h of tomorrow: a 12 h run cannot start late.
  const today = slots.slice(0, 24);
  assert.equal(cheapestWindow(today, 12, 24, NOW).start >= currentSlot(today, NOW).start, true);
  assert.equal(cheapestWindow(today, 12, 1, new Date('2026-06-10T20:10:00Z')), null);
  assert.equal(cheapestWindow([], 1, 6, NOW), null);
});
