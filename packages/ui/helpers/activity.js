import { CAPABILITIES } from '../../shared/access/roles.js';
import {
  ACTIVITY_TIMEZONE,
  MAX_MONTHS,
  PRESETS,
  addMonths,
  monthCount,
  monthOf,
  presetRange,
  rangeProblem,
} from '../../shared/activity/period.js';
import { Status } from './constants/status.js';
import en from './locales/en.js';
import fr from './locales/fr.js';

const MESSAGES = { en, fr };

// Helpers of the Activity page (ADR 0030): the figures and the text its
// sections show, kept pure so they are tested on values. Months are
// 'YYYY-MM' strings, already in Europe/Paris when they leave the server.

// The period of the page: a shortcut, and the first and last month it stands
// for (both included, Paris calendar months). The bounds are computed once,
// for the server and for here (packages/shared/activity/period.js).
export { PRESETS, MAX_MONTHS };

// The shortcuts, in the order they are shown; the current month is the default.
export const PERIOD_SHORTCUTS = [
  PRESETS.CURRENT,
  PRESETS.PREVIOUS,
  PRESETS.QUARTER,
  PRESETS.YEAR,
  PRESETS.PREVIOUS_YEAR,
  PRESETS.ALL,
  PRESETS.CUSTOM,
];
export const DEFAULT_PRESET = PRESETS.CURRENT;

/**
 * @param {string} preset one of PRESETS
 * @param {Date} [now]
 * @param {?string} [firstMonth] the first month with data, for `all`
 * @returns {{preset: string, from: string, to: string}} the period a shortcut
 *   stands for
 */
export function periodOfPreset(preset, now, firstMonth) {
  return { preset, ...presetRange(preset, now, firstMonth) };
}

/**
 * The period the page opens with: the current month.
 *
 * @param {Date} [now]
 * @returns {{preset: string, from: string, to: string}}
 */
export function defaultPeriod(now) {
  return periodOfPreset(DEFAULT_PRESET, now);
}

/**
 * Why a custom range cannot be used, as the key of its message under
 * `activity.`, or null when it can.
 *
 * @param {string} from 'YYYY-MM'
 * @param {string} to 'YYYY-MM'
 * @param {Date} [now]
 * @returns {?string}
 */
export function customRangeProblem(from, to, now) {
  const problem = rangeProblem(from, to, now);
  if (!problem) return null;
  return {
    format: 'periodInvalid',
    order: 'periodInverted',
    future: 'periodFuture',
    tooLong: 'periodTooLong',
  }[problem];
}

/**
 * The years a custom range offers: from the first year with data (the last 20
 * years when it is not known, never further back than a request may go) to the
 * current one, oldest first.
 *
 * @param {Date} [now]
 * @param {?string} [firstMonth] 'YYYY-MM', the first month with data
 * @returns {number[]}
 */
export function yearOptions(now, firstMonth) {
  const current = monthOf(now || new Date());
  const widest = Number(addMonths(current, -(MAX_MONTHS - 1)).slice(0, 4));
  const known = /^\d{4}-\d{2}$/.test(firstMonth || '')
    ? Number(firstMonth.slice(0, 4))
    : widest;
  const last = Number(current.slice(0, 4));
  const years = [];
  for (
    let year = Math.min(Math.max(known, widest), last);
    year <= last;
    year += 1
  ) {
    years.push(year);
  }
  return years;
}

/**
 * @param {string} locale
 * @returns {Array<{value: number, text: string}>} the twelve months, 1 to 12,
 *   named in the language of the viewer
 */
export function monthOptions(locale) {
  return Array.from({ length: 12 }, (_, index) => ({
    value: index + 1,
    text: capitalized(
      new Intl.DateTimeFormat(locale, {
        month: 'long',
        timeZone: 'UTC',
      }).format(new Date(Date.UTC(2026, index, 1))),
      locale
    ),
  }));
}

function capitalized(text, locale) {
  return text.charAt(0).toLocaleUpperCase(locale) + text.slice(1);
}

/**
 * @param {Array<Object>} months rows of the summary, oldest first
 * @param {{from: string, to: string}} period
 * @returns {Array<Object>} the rows inside the period: the figures, the table
 */
export function rowsInPeriod(months, { from, to }) {
  return months.filter((row) => row.month >= from && row.month <= to);
}

// The months the table shows first, and the ones each step adds.
export const MONTHS_PER_STEP = 12;

/**
 * The rows of the summary table that are shown: the first `count`, newest
 * first, and always the open month with the ones before it, so that it never
 * hides in the folded part.
 *
 * @param {Array<{month: string}>} rows newest first
 * @param {number} count how many rows were asked
 * @param {string} openMonth 'YYYY-MM' or ''
 * @returns {Array<Object>}
 */
export function visibleRows(rows, count, openMonth) {
  const open = rows.findIndex(({ month }) => month === openMonth);
  return rows.slice(0, Math.max(count, open + 1));
}

/**
 * @param {number} total rows of the table
 * @param {number} shown rows shown now
 * @returns {{count: number, hidden: number}} what the next step adds, and
 *   what stays hidden now
 */
export function nextStep(total, shown) {
  const hidden = Math.max(total - shown, 0);
  return { count: Math.min(MONTHS_PER_STEP, hidden), hidden };
}

/**
 * The months of a period in words, for the KPIs and the notes.
 *
 * @param {string} from 'YYYY-MM'
 * @param {string} to 'YYYY-MM'
 * @param {string} locale
 * @returns {string} 'April 2026', or 'Jan 2025 – Apr 2026'
 */
export function periodRangeText(from, to, locale) {
  if (from === to) return formatMonth(from, locale);
  const short = (month) =>
    new Intl.DateTimeFormat(locale, {
      month: 'short',
      year: 'numeric',
      timeZone: 'UTC',
    }).format(firstOf(month));
  return `${short(from)} – ${short(to)}`;
}

export { monthCount };

// A month names its first day, read in UTC so no zone moves it.
const firstOf = (month) => {
  const [year, number] = month.split('-').map(Number);
  return new Date(Date.UTC(year, number - 1, 1));
};

/**
 * @param {string} month 'YYYY-MM'
 * @param {string} locale 'fr' or 'en'
 * @returns {string} eg. 'March 2026'
 */
export function formatMonth(month, locale) {
  return new Intl.DateTimeFormat(locale, {
    month: 'long',
    year: 'numeric',
    timeZone: 'UTC',
  }).format(firstOf(month));
}

/**
 * @param {string} month 'YYYY-MM'
 * @param {string} locale
 * @returns {string} the short month for a chart axis, eg. 'Mar 26'
 */
export function formatMonthShort(month, locale) {
  return new Intl.DateTimeFormat(locale, {
    month: 'short',
    year: '2-digit',
    timeZone: 'UTC',
  }).format(firstOf(month));
}

/**
 * @param {number} value
 * @param {string} locale
 * @returns {string} the number with the grouping of the language
 */
export function formatCount(value, locale) {
  return new Intl.NumberFormat(locale).format(value);
}

/**
 * @param {Array<Object>} months rows of the summary
 * @param {string} metric a key of a row
 * @returns {number} the sum over the period, for a KPI
 */
export function totalOf(months, metric) {
  return months.reduce((sum, row) => sum + (row[metric] || 0), 0);
}

/**
 * @param {Array<Object>} months rows of the summary, oldest first
 * @param {string} metric a key of a row
 * @returns {number} the figure of the last month, for a KPI that must not be
 *   summed (the same active user in three months is one user, not three)
 */
export function latestOf(months, metric) {
  return months.length ? months[months.length - 1][metric] || 0 : 0;
}

/**
 * The note under the active users: since when sign-ins are recorded.
 *
 * @param {Date|string|null} startsOn the first sign-in event
 * @param {string} locale 'fr' or 'en'
 * @returns {?string} null when no sign-in was recorded yet
 */
export function historyNote(startsOn, locale) {
  if (!startsOn) return null;
  const date = new Intl.DateTimeFormat(locale, {
    dateStyle: 'long',
    timeZone: ACTIVITY_TIMEZONE,
  }).format(new Date(startsOn));
  const template = (MESSAGES[locale] || MESSAGES.en).activity.historyNote;
  return template.replace('{date}', date);
}

/**
 * @param {Array<Object>} months rows of the summary
 * @param {string[]} metrics keys of a row
 * @returns {boolean} whether every month holds nothing: empty, not failed
 */
export function isEmptySeries(months, metrics) {
  return months.every((row) => metrics.every((metric) => !row[metric]));
}

/**
 * @param {Object} section
 * @param {boolean} [section.loading]
 * @param {Error} [section.error]
 * @param {Array} [section.items]
 * @returns {'loading'|'error'|'empty'|'loaded'}
 */
export function sectionState({ loading, error, items }) {
  if (loading) return 'loading';
  if (error) return 'error';
  return items && items.length ? 'loaded' : 'empty';
}

/**
 * A chart in words, for those who cannot see it.
 *
 * @param {Object} chart
 * @param {string} chart.metricLabel
 * @param {Array<{month: string, value: number}>} chart.months
 * @param {string} chart.locale
 * @returns {string} eg. 'Emails created. January 2026: 1. March 2026: 2.'
 */
export function chartAlternative({ metricLabel, months, locale }) {
  if (months.length > ALTERNATIVE_MAX_MONTHS) {
    return longChartAlternative({ metricLabel, months, locale });
  }
  const values = months.map(
    ({ month, value }) =>
      `${formatMonth(month, locale)}: ${formatCount(value, locale)}`
  );
  return [metricLabel, ...values].join('. ') + '.';
}

// Beyond this many months the text alternative sums up, as reading every month
// aloud would bury the figures: the table under the chart holds them all.
const ALTERNATIVE_MAX_MONTHS = 36;

function longChartAlternative({ metricLabel, months, locale }) {
  const highest = months.reduce((best, row) =>
    row.value > best.value ? row : best
  );
  const text = (MESSAGES[locale] || MESSAGES.en).activity.chartLong;
  return text
    .replace('{metric}', metricLabel)
    .replace('{count}', formatCount(months.length, locale))
    .replace('{from}', formatMonth(months[0].month, locale))
    .replace('{to}', formatMonth(months[months.length - 1].month, locale))
    .replace('{highest}', formatMonth(highest.month, locale))
    .replace('{value}', formatCount(highest.value, locale));
}

/**
 * A daily chart in words, for those who cannot see it.
 *
 * @param {Object} chart
 * @param {string} chart.metricLabel
 * @param {string} chart.month 'YYYY-MM', the month the days belong to
 * @param {Array<{day: number, value: number}>} chart.days
 * @param {string} chart.locale
 * @returns {string} eg. 'Emails created, April 2026. 1: 0. 2: 3.'
 */
export function dayAlternative({ metricLabel, month, days, locale }) {
  const values = days.map(
    ({ day, value }) => `${day}: ${formatCount(value, locale)}`
  );
  return (
    [`${metricLabel}, ${formatMonth(month, locale)}`, ...values].join('. ') +
    '.'
  );
}

/**
 * @param {{from: string, to: string}} period
 * @returns {boolean} whether the period is exactly one calendar month: the
 *   chart then draws its days
 */
export function isSingleMonth({ from, to }) {
  return from === to;
}

/**
 * @param {Array<Object>} months rows of the summary, oldest first
 * @returns {Array<Object>} the same rows, newest first, as the table lists them
 */
export function summaryRows(months) {
  return [...months].reverse();
}

/**
 * The icon and the colour of each metric: one colour per kind of figure, the
 * same everywhere it appears (its KPI, its chart, the icon of its title), so
 * that a figure is recognised at a glance. Defined here and nowhere else: a
 * component reads `METRICS[metric].color`, it never names a colour.
 *
 * Every colour comes from a brand variable of the theme (docs/design-system/
 * 01-tokens.md), never a hex and never a shade Vuetify generates (`darken`,
 * `lighten`: they are not tokens, and `lighten1` of the primary is not even
 * lighter-looking):
 * - emails (and the ESP exports, which are emails): `accent`, the colour of the
 *   app, the main metric;
 * - custom blocks: a lightened `primary`, 55 % of it over white (a slate teal
 *   of #788d96 with the default brand), so that it follows the brand colour
 *   of the company; no functional colour (warning, success, error, info)
 *   ever stands for data;
 * - active users: `secondary`, a navy;
 * - templates: `primary`, the dark teal, the quietest of the four.
 * All four are brand colours a company can customize (white-label). On white,
 * the accent is 2.65:1, the blocks 3.47:1, the secondary 7.98:1 and the
 * primary 13.92:1: only the accent is under the 3:1 of a fill, so the colour
 * never carries a figure alone: the value and the name are in the ink of the
 * page (the glyph of an icon too), and a chart comes with its data table.
 * `neutral` is the grey of the integrations' call log, which has no KPI.
 */
export const METRICS = {
  emails: { icon: 'mdi-email-outline', color: 'var(--v-accent-base)' },
  customBlocks: {
    icon: 'mdi-view-grid-plus-outline',
    color: 'color-mix(in srgb, var(--v-primary-base) 55%, white)',
  },
  activeUsers: {
    icon: 'mdi-account-multiple-outline',
    color: 'var(--v-secondary-base)',
  },
  templates: {
    icon: 'mdi-view-dashboard-outline',
    color: 'var(--v-primary-base)',
  },
  espExports: { icon: 'mdi-send-outline', color: 'var(--v-accent-base)' },
  apiLogs: { icon: 'mdi-api', color: 'var(--gray-800)' },
};

/**
 * The month a click on the chart or on the table picks: a month with emails
 * opens its list, the one already picked closes it, any other is ignored.
 *
 * @param {string} selected the month picked now, or ''
 * @param {string} month the month clicked, 'YYYY-MM'
 * @param {Array<Object>} months rows of the summary
 * @returns {string} the month to pick, or '' for none
 */
export function toggleMonth(selected, month, months) {
  if (month && month === selected) return '';
  const row = months.find((item) => item.month === month);
  return row && row.emails ? month : selected;
}

/**
 * @param {Array<Object>} months rows of the summary, oldest first
 * @param {string} month the picked month, or ''
 * @returns {number} the position of its bar on the chart, -1 for none
 */
export function selectedIndexOf(months, month) {
  return month ? months.findIndex((row) => row.month === month) : -1;
}

/**
 * @param {Array<Object>} months rows of the summary, oldest first
 * @param {number} index the position of a bar on the chart
 * @returns {string} its month, or '' when there is no such bar
 */
export function monthAt(months, index) {
  return (months[index] && months[index].month) || '';
}

const DATE_TIME_OPTIONS = {
  year: 'numeric',
  month: '2-digit',
  day: '2-digit',
  hour: '2-digit',
  minute: '2-digit',
  hourCycle: 'h23',
  timeZone: ACTIVITY_TIMEZONE,
};

/**
 * The date of an email, in Paris time: the time the months are counted in.
 *
 * @param {Date|string} value an instant
 * @param {string} locale 'fr' or 'en'
 * @returns {string} eg. '01/03/2026 00:30', or a dash when there is none
 */
export function formatDateTime(value, locale) {
  if (!value) return '–';
  return new Intl.DateTimeFormat(locale, DATE_TIME_OPTIONS).format(
    new Date(value)
  );
}

/**
 * @param {Object} [location] names, as the server sends them
 * @param {string} [location.workspace]
 * @param {string} [location.folder]
 * @param {string} [location.subfolder]
 * @returns {string} the path from the workspace down, or a dash
 */
export function locationLabel(location) {
  const { workspace, folder, subfolder } = location || {};
  const path = [workspace, folder, subfolder].filter(Boolean).join(' › ');
  return path || '–';
}

// The ESPs as the profile form names them: product names, not translated.
const ESP_LABELS = {
  SENDINBLUE: 'Brevo (ex-SendinBlue)',
  ACTITO: 'Actito',
  DSC: 'DSC',
  ADOBE: 'Adobe Campaign',
};

/**
 * @param {?string} type an ESP type of a profile
 * @returns {string} its name, the type itself when it is not known, or a dash
 */
export function espTypeLabel(type) {
  if (!type) return '–';
  return ESP_LABELS[type] || type;
}

/**
 * The Activity entry of the settings navigation (General category): shown to
 * whoever holds `activity.read` (company admin, tech admin, super admin), and
 * to nobody else. Visibility only: the page and the route check the right.
 *
 * @param {function(string): boolean} can the store's `CAN`
 * @returns {{id: string, route: string}|null}
 */
export function activityNavigationEntry(can) {
  // The Platform view is the page of whoever holds `activity.read-platform`:
  // its entry is in the super admin category, where a super admin finds it
  // without a company selected. The Company view's is in General.
  if (can(CAPABILITIES.ACTIVITY_READ_PLATFORM)) {
    return { id: 'activity', route: '/activity', category: 'superAdmin' };
  }
  return can(CAPABILITIES.ACTIVITY_READ)
    ? { id: 'activity', route: '/activity', category: 'general' }
    : null;
}

/**
 * The page opened after signing in, when it is not the home page: the
 * Platform view for whoever holds `activity.read-platform` (a super admin, the
 * bootstrap account), none for anyone else, who keeps the home page.
 *
 * @param {function(string): boolean} can the store's `CAN`
 * @returns {string|null}
 */
export function activityLandingRoute(can) {
  return can(CAPABILITIES.ACTIVITY_READ_PLATFORM) ? '/activity' : null;
}

/**
 * Which view of the page a visitor opens first (ADR 0030): the Platform view
 * for whoever holds `activity.read-platform`, the Company view for whoever
 * holds `activity.read`, none for anyone else.
 *
 * @param {function(string): boolean} can the store's `CAN`
 * @returns {'platform'|'company'|null}
 */
export function activityViewOf(can) {
  if (can(CAPABILITIES.ACTIVITY_READ_PLATFORM)) return 'platform';
  if (can(CAPABILITIES.ACTIVITY_READ)) return 'company';
  return null;
}

/**
 * How a log shows its HTTP status: a colour of the design system's chips and
 * the key of the words that say what it means (the colour is never alone).
 *
 * @param {*} status what the server sends: a whole number, or null
 * @returns {{color: string, key: string}} `key` is under `activity.`
 */
export function logStatusOf(status) {
  if (Number.isInteger(status)) {
    if (status >= 200 && status < 300) {
      return { color: 'success', key: 'logStatusOk' };
    }
    if (status >= 400 && status < 500) {
      return { color: 'warning', key: 'logStatusClientError' };
    }
    if (status >= 500 && status < 600) {
      return { color: 'error', key: 'logStatusServerError' };
    }
  }
  return { color: 'grey', key: 'logStatusUnknown' };
}

// What the comparison can rank the companies on, in the order of the KPIs.
export const COMPARISON_METRICS = [
  'emails',
  'customBlocks',
  'activeUsers',
  'templates',
];

// The statuses a company can have (the model's, server: group/status.js),
// the filter offers each of them, the default one first.
export const PLATFORM_STATUS_OPTIONS = [
  Status.ACTIVE,
  Status.DEMO,
  Status.INACTIVE,
];
// Shown until the filter adds others: the active companies alone.
export const DEFAULT_PLATFORM_STATUSES = [Status.ACTIVE];

// The first entry of the status filter, standing for every status. It is not
// a status: it is never sent.
export const ALL_STATUSES = '__all__';

/**
 * The statuses a change of the filter selects. The entry `All` selects every
 * status; checking every status one by one is the same thing. Unchecking the
 * last status, or `All` itself, goes back to the default (the active
 * companies alone), never to nothing. A select appends the entry just
 * checked, so the last one says what the user did.
 *
 * @param {string[]} next what the select holds
 * @returns {string[]} real statuses only, never `ALL_STATUSES`
 */
export function selectStatuses(next) {
  const list = next || [];
  if (list[list.length - 1] === ALL_STATUSES)
    return [...PLATFORM_STATUS_OPTIONS];
  const statuses = list.filter((status) => status !== ALL_STATUSES);
  if (PLATFORM_STATUS_OPTIONS.every((status) => statuses.includes(status))) {
    return [...PLATFORM_STATUS_OPTIONS];
  }
  return statuses.length ? statuses : [...DEFAULT_PLATFORM_STATUSES];
}

/**
 * What the status select shows as checked: `All` alone when every status is
 * selected (the same convention as the company filter), else the statuses.
 *
 * @param {string[]} statuses the selected statuses
 * @returns {string[]}
 */
export function statusSelectionOf(statuses) {
  const list = statuses || [];
  return PLATFORM_STATUS_OPTIONS.every((status) => list.includes(status))
    ? [ALL_STATUSES]
    : list;
}

// The first entry of the company filter, standing for every company. It is
// not an id: it is never sent.
export const ALL_COMPANIES = '__all__';

/**
 * The companies a change of the company filter selects. `All` is the default
 * and holds alone: checking a company unchecks it and keeps the companies
 * checked; checking it, or unchecking the last company, is `All` again. A
 * select appends the entry just checked, so the last one says what the user
 * did, whatever the selection was before.
 *
 * @param {string[]} next what the select holds
 * @returns {string[]} `[ALL_COMPANIES]`, or company ids
 */
export function selectCompanies(next) {
  const list = next || [];
  if (list[list.length - 1] === ALL_COMPANIES) return [ALL_COMPANIES];
  const ids = list.filter((id) => id !== ALL_COMPANIES);
  return ids.length ? ids : [ALL_COMPANIES];
}

/**
 * @param {string[]} selection from selectCompanies
 * @returns {string[]} the ids to send; none for every company
 */
export function companyIdsOf(selection) {
  return (selection || []).filter((id) => id !== ALL_COMPANIES);
}

// Companies in the comparison chart: more bars would not be readable.
export const COMPARISON_SIZE = 10;

/**
 * The companies to draw in the comparison, the highest first. A company with
 * nothing on the metric is left out: a bar of zero compares nothing.
 *
 * @param {Array<Object>} companies rows of the platform summary
 * @param {string} metric one of COMPARISON_METRICS
 * @param {number} [limit]
 * @returns {Array<Object>}
 */
export function comparisonRows(companies, metric, limit = COMPARISON_SIZE) {
  return companies
    .filter((company) => (company[metric] || 0) > 0)
    .sort(
      (a, b) =>
        b[metric] - a[metric] || String(a.name).localeCompare(String(b.name))
    )
    .slice(0, limit);
}

/**
 * The totals row of the Platform view as the one-month summary the KPI cards
 * read: they take the total of the emails and custom blocks, and the last
 * figure of the active users.
 *
 * @param {?Object} totals `totals` of the platform summary
 * @returns {Array<Object>}
 */
export function totalsAsMonths(totals) {
  return totals ? [{ month: '', ...totals }] : [];
}

// What a list sends to ask for a page; a download is the whole list.
const PAGING_PARAMS = ['cursor', 'limit'];

/**
 * The address of the CSV download of a list: its route and the filters the
 * list is read with (never the paging), what is empty left out.
 *
 * @param {string} route the route of the download
 * @param {Object} [params] the filters of the list
 * @returns {string}
 */
export function activityExportHref(route, params = {}) {
  const query = new URLSearchParams();
  Object.entries(params).forEach(([name, value]) => {
    if (PAGING_PARAMS.includes(name)) return;
    if (value === undefined || value === null || value === '') return;
    query.append(name, String(value));
  });
  const text = query.toString();
  return text ? `${route}?${text}` : route;
}
