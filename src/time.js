// -----------------------------------------------------------------------------
// Time helpers. Dutch energy prices follow the Amsterdam calendar day: "today"
// is the local day, whatever the timezone of the container (usually UTC).
// -----------------------------------------------------------------------------

export const TIMEZONE = 'Europe/Amsterdam';
export const HOUR_MS = 3_600_000;

const partsFormat = new Intl.DateTimeFormat('en-CA', {
  timeZone: TIMEZONE,
  hourCycle: 'h23',
  year: 'numeric',
  month: '2-digit',
  day: '2-digit',
  hour: '2-digit',
  minute: '2-digit',
  second: '2-digit',
});

function localParts(instant) {
  const parts = {};
  for (const { type, value } of partsFormat.formatToParts(instant)) {
    parts[type] = Number(value);
  }
  return parts;
}

// Offset of Amsterdam from UTC at an instant, in ms.
function offsetAt(instant) {
  const p = localParts(instant);
  return Date.UTC(p.year, p.month - 1, p.day, p.hour, p.minute, p.second) - instant.getTime();
}

/** Local date of an instant, as `YYYY-MM-DD`. */
export function localDateKey(instant) {
  const p = localParts(instant);
  return `${p.year}-${String(p.month).padStart(2, '0')}-${String(p.day).padStart(2, '0')}`;
}

/**
 * The instant of the local midnight, `dayOffset` days after the day of
 * `instant`. Computed through the calendar, so a 23 h or 25 h day (clock
 * change) still starts at 00:00 local.
 */
export function localMidnight(instant, dayOffset = 0) {
  const p = localParts(instant);
  const utcGuess = Date.UTC(p.year, p.month - 1, p.day + dayOffset);
  const first = utcGuess - offsetAt(new Date(utcGuess));
  return new Date(utcGuess - offsetAt(new Date(first)));
}

// One formatter per language, built once: each Intl.DateTimeFormat holds
// native ICU memory the garbage collector does not see, so one per widget
// render would grow the container's memory until it is killed.
const timeFormats = new Map();

/** `HH:MM` of an instant in Amsterdam, in the user's language. */
export function formatTime(instant, language = 'en') {
  let format = timeFormats.get(language);
  if (!format) {
    format = new Intl.DateTimeFormat(language, {
      timeZone: TIMEZONE,
      hour: '2-digit',
      minute: '2-digit',
    });
    timeFormats.set(language, format);
  }
  return format.format(instant);
}
