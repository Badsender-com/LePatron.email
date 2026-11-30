'use strict';

// The period of the Activity page (ADR 0030): a range of calendar months in
// Europe/Paris, from a first month to a last one, both included. The one place
// that computes its bounds: the server reads it to validate a request and to
// list the months, the UI reads it to build the shortcuts and the custom
// range, so that they cannot disagree. A month is a 'YYYY-MM' string.
//
// No syntax that needs a Babel helper here (spread, classes, `for...of`): the
// UI's build compiles this file, as it does roles.js, and an injected helper
// import would turn it into a module that can no longer use `module.exports`.

const ACTIVITY_TIMEZONE = 'Europe/Paris';
// The widest range a request may name (ADR 0030).
const MAX_MONTHS = 24;

const PRESETS = Object.freeze({
  CURRENT: 'current',
  PREVIOUS: 'previous',
  QUARTER: 'quarter',
  YEAR: 'year',
  PREVIOUS_YEAR: 'previousYear',
  ALL: 'all',
  CUSTOM: 'custom',
});

const MONTH = /^(\d{4})-(0[1-9]|1[0-2])$/;
const pad = (n) => String(n).padStart(2, '0');

const monthFormat = new Intl.DateTimeFormat('en-US', {
  timeZone: ACTIVITY_TIMEZONE,
  year: 'numeric',
  month: '2-digit',
});

/**
 * @param {Date} date
 * @returns {string} the Paris month of the instant, 'YYYY-MM'
 */
function monthOf(date) {
  const parts = {};
  monthFormat.formatToParts(date).forEach((part) => {
    parts[part.type] = part.value;
  });
  return `${parts.year}-${parts.month}`;
}

const dayFormat = new Intl.DateTimeFormat('en-US', {
  timeZone: ACTIVITY_TIMEZONE,
  day: 'numeric',
});

/**
 * @param {Date} date
 * @returns {number} the Paris day of the month of the instant, 1 to 31
 */
function dayOf(date) {
  return Number(dayFormat.format(date));
}

/**
 * @param {string} month 'YYYY-MM'
 * @returns {number} how many days the calendar month holds, 28 to 31
 */
function daysInMonth(month) {
  const match = MONTH.exec(month);
  if (!match) throw new RangeError(`Not a month: ${month}`);
  return new Date(Date.UTC(Number(match[1]), Number(match[2]), 0)).getUTCDate();
}

/**
 * The days a daily series covers in a month: all of them, or up to today when
 * it is the current month.
 *
 * @param {string} month 'YYYY-MM'
 * @param {Date} [now]
 * @returns {number}
 */
function daysShown(month, now) {
  const at = now || new Date();
  return month === monthOf(at) ? dayOf(at) : daysInMonth(month);
}

/**
 * @param {*} value
 * @returns {boolean} whether it is a 'YYYY-MM' string
 */
function isMonth(value) {
  return typeof value === 'string' && MONTH.test(value);
}

/**
 * @param {string} month 'YYYY-MM'
 * @param {number} [by=1] months to add, negative to go back
 * @returns {string}
 */
function addMonths(month, by) {
  const match = MONTH.exec(month);
  if (!match) throw new RangeError(`Not a month: ${month}`);
  const index =
    Number(match[1]) * 12 +
    (Number(match[2]) - 1) +
    (by === undefined ? 1 : by);
  return `${Math.floor(index / 12)}-${pad((index % 12) + 1)}`;
}

/**
 * @param {string} from 'YYYY-MM'
 * @param {string} to 'YYYY-MM', not before `from`
 * @returns {number} how many months the range holds, both ends included
 */
function monthCount(from, to) {
  const a = MONTH.exec(from);
  const b = MONTH.exec(to);
  return (Number(b[1]) - Number(a[1])) * 12 + (Number(b[2]) - Number(a[2])) + 1;
}

/**
 * @param {string} from 'YYYY-MM'
 * @param {string} to 'YYYY-MM', not before `from`
 * @returns {string[]} every month of the range, oldest first
 */
function monthsBetween(from, to) {
  const list = [];
  for (let i = 0, count = monthCount(from, to); i < count; i += 1) {
    list.push(addMonths(from, i));
  }
  return list;
}

/**
 * Why a range cannot be read, or null when it can.
 *
 * @param {*} from
 * @param {*} to
 * @param {Date} [now]
 * @returns {null|'format'|'order'|'future'|'tooLong'}
 */
function rangeProblem(from, to, now) {
  if (!isMonth(from) || !isMonth(to)) return 'format';
  if (from > to) return 'order';
  if (to > monthOf(now || new Date())) return 'future';
  if (monthCount(from, to) > MAX_MONTHS) return 'tooLong';
  return null;
}

/**
 * The range a shortcut stands for, all in Paris calendar months. `all` is the
 * widest range allowed, ending on the current month: the first month that has
 * data is not known here (the page trims the months before it).
 *
 * @param {string} preset one of PRESETS, but `custom`
 * @param {Date} [now]
 * @returns {{from: string, to: string}}
 */
function presetRange(preset, now) {
  const current = monthOf(now || new Date());
  const year = current.slice(0, 4);
  switch (preset) {
    case PRESETS.PREVIOUS: {
      const previous = addMonths(current, -1);
      return { from: previous, to: previous };
    }
    case PRESETS.QUARTER: {
      // The first month of the calendar quarter (January, April, July or
      // October), up to the current month: one month in the first month of a
      // quarter.
      const first = Math.floor((Number(current.slice(5)) - 1) / 3) * 3 + 1;
      return { from: `${year}-${String(first).padStart(2, '0')}`, to: current };
    }
    case PRESETS.YEAR:
      return { from: `${year}-01`, to: current };
    case PRESETS.PREVIOUS_YEAR: {
      const last = String(Number(year) - 1);
      return { from: `${last}-01`, to: `${last}-12` };
    }
    case PRESETS.ALL:
      return { from: addMonths(current, -(MAX_MONTHS - 1)), to: current };
    case PRESETS.CURRENT:
    default:
      return { from: current, to: current };
  }
}

module.exports = {
  ACTIVITY_TIMEZONE,
  MAX_MONTHS,
  PRESETS,
  monthOf,
  dayOf,
  daysInMonth,
  daysShown,
  isMonth,
  addMonths,
  monthCount,
  monthsBetween,
  rangeProblem,
  presetRange,
};
