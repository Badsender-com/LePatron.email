'use strict';

/**
 * Months of the Activity page (ADR 0030): calendar months in Europe/Paris,
 * the one timezone every live query and every rollup shares. A month is a
 * 'YYYY-MM' string. No library: `Intl` knows the zone and its summer time.
 */

const ACTIVITY_TIMEZONE = 'Europe/Paris';
const MAX_MONTHS = 24;
const DEFAULT_MONTHS = 12;

const clockFormat = new Intl.DateTimeFormat('en-US', {
  timeZone: ACTIVITY_TIMEZONE,
  hourCycle: 'h23',
  year: 'numeric',
  month: '2-digit',
  day: '2-digit',
  hour: '2-digit',
  minute: '2-digit',
  second: '2-digit',
});

// The wall clock of Paris at an instant, as numbers.
function clockOf(date) {
  const parts = Object.fromEntries(
    clockFormat.formatToParts(date).map(({ type, value }) => [type, +value])
  );
  return parts;
}

const pad = (n) => String(n).padStart(2, '0');

/**
 * @param {Date} date
 * @returns {string} the Paris month of the instant, 'YYYY-MM'
 */
function monthOf(date) {
  const { year, month } = clockOf(date);
  return `${year}-${pad(month)}`;
}

function parseMonth(month) {
  const match = /^(\d{4})-(0[1-9]|1[0-2])$/.exec(month);
  if (!match) throw new RangeError(`Not a month: ${month}`);
  return { year: +match[1], month: +match[2] };
}

// Paris minus UTC at an instant, in milliseconds (3 600 000 or 7 200 000).
function offsetAt(date) {
  const c = clockOf(date);
  const asUtc = Date.UTC(
    c.year,
    c.month - 1,
    c.day,
    c.hour,
    c.minute,
    c.second
  );
  return asUtc - Math.floor(date.getTime() / 1000) * 1000;
}

/**
 * @param {string} month 'YYYY-MM'
 * @returns {Date} the first instant of the month in Paris (00:00 on the 1st)
 */
function startOfMonth(month) {
  const { year, month: m } = parseMonth(month);
  const wallClockAsUtc = Date.UTC(year, m - 1, 1);
  // Summer time never starts or ends at midnight on the 1st, so the offset
  // read at a first guess is right; reading it again settles the guess.
  const guess = wallClockAsUtc - offsetAt(new Date(wallClockAsUtc));
  return new Date(wallClockAsUtc - offsetAt(new Date(guess)));
}

/**
 * @param {string} month 'YYYY-MM'
 * @param {number} [by] months to add, negative to go back
 * @returns {string}
 */
function addMonths(month, by = 1) {
  const { year, month: m } = parseMonth(month);
  const index = year * 12 + (m - 1) + by;
  return `${Math.floor(index / 12)}-${pad((index % 12) + 1)}`;
}

/**
 * @param {number} count 1 to 24
 * @param {Date} [now]
 * @returns {string[]} the `count` months up to the current one, oldest first
 */
function lastMonths(count, now = new Date()) {
  if (!Number.isInteger(count) || count < 1 || count > MAX_MONTHS) {
    throw new RangeError(`A period is 1 to ${MAX_MONTHS} months, not ${count}`);
  }
  const current = monthOf(now);
  return Array.from({ length: count }, (_, i) =>
    addMonths(current, i - (count - 1))
  );
}

module.exports = {
  ACTIVITY_TIMEZONE,
  MAX_MONTHS,
  DEFAULT_MONTHS,
  monthOf,
  startOfMonth,
  addMonths,
  lastMonths,
};
