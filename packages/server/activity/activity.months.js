'use strict';

/**
 * Months of the Activity page (ADR 0030): calendar months in Europe/Paris,
 * the one timezone every live query and every rollup shares. A month is a
 * 'YYYY-MM' string. No library: `Intl` knows the zone and its summer time.
 */

const period = require('../../shared/activity/period.js');

// The zone, the ceiling and the arithmetic on months are shared with the UI
// (packages/shared/activity/period.js): one computation of the bounds.
const { ACTIVITY_TIMEZONE, MAX_MONTHS, monthOf, addMonths } = period;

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
  monthOf,
  startOfMonth,
  addMonths,
  lastMonths,
  rangeProblem: period.rangeProblem,
  monthsBetween: period.monthsBetween,
  daysShown: period.daysShown,
};
