// -----------------------------------------------------------------------------
// Pure functions over a list of hourly slots `{ start: Date, price }`, sorted
// by start. No I/O here: everything takes the current time as an argument.
// -----------------------------------------------------------------------------

import { HOUR_MS, localMidnight } from './time.js';

// Round to the 5 decimals the market uses, so 0.1 + 0.2 noise never reaches Gladys.
export const round = (value) => Math.round(value * 1e5) / 1e5;

/** The slot running at `now`, or undefined. */
export function currentSlot(slots, now) {
  return slots.find((slot) => slot.start <= now && now < slot.start.getTime() + HOUR_MS);
}

/** The slot starting right after the current one, or undefined. */
export function nextSlot(slots, now) {
  const current = currentSlot(slots, now);
  if (!current) return undefined;
  const nextStart = current.start.getTime() + HOUR_MS;
  return slots.find((slot) => slot.start.getTime() === nextStart);
}

/** The slots of the local day `dayOffset` days from `now` (0 = today). */
export function slotsOfDay(slots, now, dayOffset = 0) {
  const from = localMidnight(now, dayOffset);
  const till = localMidnight(now, dayOffset + 1);
  return slots.filter((slot) => slot.start >= from && slot.start < till);
}

/** Average, cheapest and most expensive slot of a list, or null when empty. */
export function summarize(slots) {
  if (slots.length === 0) return null;
  let min = slots[0];
  let max = slots[0];
  let sum = 0;
  for (const slot of slots) {
    sum += slot.price;
    if (slot.price < min.price) min = slot;
    if (slot.price > max.price) max = slot;
  }
  return { average: round(sum / slots.length), min, max, count: slots.length };
}

/**
 * The cheapest run of `hours` consecutive hours starting within the next
 * `withinHours` hours (a run may extend past that horizon). A run that has
 * already begun counts from its first full hour: the slot running now is a
 * candidate start.
 *
 * @returns {{ start: Date, end: Date, average: number } | null} null when the
 * known prices do not cover a full run.
 */
export function cheapestWindow(slots, hours, withinHours, now) {
  const first = currentSlot(slots, now);
  if (!first) return null;
  const horizon = now.getTime() + withinHours * HOUR_MS;
  const candidates = slots.filter((slot) => slot.start >= first.start && slot.start < horizon);
  let best = null;
  for (const candidate of candidates) {
    let sum = 0;
    let complete = true;
    for (let i = 0; i < hours; i += 1) {
      const wanted = candidate.start.getTime() + i * HOUR_MS;
      const slot = slots.find((s) => s.start.getTime() === wanted);
      if (!slot) {
        complete = false;
        break;
      }
      sum += slot.price;
    }
    if (!complete) continue;
    const average = sum / hours;
    if (best === null || average < best.average) {
      best = {
        start: candidate.start,
        end: new Date(candidate.start.getTime() + hours * HOUR_MS),
        average,
      };
    }
  }
  return best && { ...best, average: round(best.average) };
}
