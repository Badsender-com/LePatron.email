import {
  ALL_COMPANIES,
  DEFAULT_PLATFORM_STATUSES,
  DEFAULT_PRESET,
  PLATFORM_STATUS_OPTIONS,
  PRESETS,
  customRangeProblem,
  defaultPeriod,
  periodOfPreset,
} from './activity.js';

// The filters of the Activity page in its address (ADR 0030): the period, and
// for the Platform view the statuses and the companies. Going to a company and
// back, the browser's back button or a copied link find them again; a filter
// left at its default is not written, so the menu's plain `/activity` opens
// the defaults.

const PERIOD_KEYS = ['period', 'from', 'to'];
const PLATFORM_KEYS = ['status', 'companies'];
export const FILTER_KEYS = [...PERIOD_KEYS, ...PLATFORM_KEYS];

const OBJECT_ID = /^[a-f0-9]{24}$/;
const PRESET_VALUES = Object.values(PRESETS);

function listOf(value) {
  if (typeof value !== 'string' || !value) return [];
  return value.split(',');
}

function sameList(a, b) {
  return a.length === b.length && a.every((item) => b.includes(item));
}

/**
 * The period an address names, or the default one: an unknown shortcut or a
 * custom range the page would refuse is not taken.
 *
 * @param {object} query the route's query
 * @param {Date} [now]
 * @returns {{preset: string, from: string, to: string}}
 */
export function periodFromQuery(query = {}, now) {
  const { period: preset, from, to } = query;
  if (!PRESET_VALUES.includes(preset)) return defaultPeriod(now);
  if (preset !== PRESETS.CUSTOM) return periodOfPreset(preset, now);
  if (typeof from !== 'string' || typeof to !== 'string') {
    return defaultPeriod(now);
  }
  if (customRangeProblem(from, to, now)) return defaultPeriod(now);
  return { preset, from, to };
}

/**
 * @param {{preset: string, from: string, to: string}} period
 * @returns {object} the query of a period, empty for the default one
 */
export function periodToQuery(period) {
  if (!period || period.preset === DEFAULT_PRESET) return {};
  if (period.preset !== PRESETS.CUSTOM) return { period: period.preset };
  return { period: period.preset, from: period.from, to: period.to };
}

/**
 * The Platform view's filters an address names: known statuses and company
 * ids only, the defaults for what is missing or unknown.
 *
 * @param {object} query the route's query
 * @returns {{statuses: string[], companies: string[]}}
 */
export function platformFiltersFromQuery(query = {}) {
  const statuses = listOf(query.status).filter((status) =>
    PLATFORM_STATUS_OPTIONS.includes(status)
  );
  const companies = listOf(query.companies).filter((id) => OBJECT_ID.test(id));
  return {
    statuses: statuses.length ? statuses : [...DEFAULT_PLATFORM_STATUSES],
    companies: companies.length ? companies : [ALL_COMPANIES],
  };
}

/**
 * @param {{statuses: string[], companies: string[]}} filters
 * @returns {object} the query of the filters, without those at their default
 */
export function platformFiltersToQuery({ statuses, companies }) {
  const query = {};
  if (!sameList(statuses, DEFAULT_PLATFORM_STATUSES)) {
    query.status = statuses.join(',');
  }
  const ids = companies.filter((id) => id !== ALL_COMPANIES);
  if (ids.length) query.companies = ids.join(',');
  return query;
}

/**
 * The query of the route with some of its filters replaced: the keys of
 * `group` are dropped, then `values` written. The other keys (`companyId`)
 * stay.
 *
 * @param {object} current the route's query
 * @param {string[]} group the keys being written
 * @param {object} values the new values of that group
 * @returns {object}
 */
export function withFilters(current, group, values) {
  const query = { ...current };
  group.forEach((key) => delete query[key]);
  return { ...query, ...values };
}

/**
 * @param {object} a
 * @param {object} b
 * @returns {boolean} whether two queries hold the same values
 */
export function sameQuery(a, b) {
  const keys = new Set([...Object.keys(a), ...Object.keys(b)]);
  return [...keys].every((key) => a[key] === b[key]);
}

export { PERIOD_KEYS, PLATFORM_KEYS };
