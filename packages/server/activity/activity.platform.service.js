'use strict';

/**
 * The Platform view's service (ADR 0030): every company, read from the
 * rollups, the users of a company, and the forced refresh of the rollups. It
 * checks nothing about who asks: the route did (capability and scope).
 */

const createError = require('http-errors');

const ERROR_CODES = require('../constant/error-codes.js');
const months = require('./activity.months.js');
const queries = require('./activity.queries.js');
const rollups = require('./activity.rollups.js');
const {
  DEFAULT_PAGE_SIZE,
  periodMonths,
  assertObjectId,
  encodeCursor,
  checkedPageArguments,
  readPage,
} = require('./activity.arguments.js');

const MAX_PLATFORM_COMPANIES = 200;

/**
 * The Platform view: one row per company, read from the rollups, never from
 * the live collections. `emails` and `customBlocks` are totals over the
 * period; `activeUsers` and `templates` are the last figure the period holds
 * (the same active user in three months is one user, and the templates are a
 * count of now).
 *
 * @param {Object} params
 * @param {string[]} [params.companyIds] narrows to some companies
 * @param {string[]} [params.statuses] the statuses of the companies shown,
 *   among the ones a company can have; none (or an empty list) is `active`
 *   alone
 * @param {string} [params.from] first month, 'YYYY-MM' (Paris)
 * @param {string} [params.to] last month, not before `from`, at most 240 months
 *   in all and not in the future; none is the current month
 * @param {Date} [params.now]
 * @returns {Promise<{timezone: string, firstMonth: ?string, months: string[], computedAt: ?Date, historyFrom: ?string, historyComplete: boolean, companyOptions: Array<{id: string, name: string, status: string}>, companies: Array<Object>, totals: Object}>}
 */
async function getPlatformSummary({
  companyIds,
  statuses,
  from,
  to,
  now = new Date(),
}) {
  if (
    statuses !== undefined &&
    (!Array.isArray(statuses) ||
      !statuses.every((status) => queries.PLATFORM_STATUSES.includes(status)))
  ) {
    throw new createError.BadRequest(ERROR_CODES.INVALID_ACTIVITY_STATUS);
  }
  // An empty selection is the default, never every company.
  const shownStatuses =
    statuses && statuses.length ? statuses : queries.DEFAULT_PLATFORM_STATUSES;
  if (companyIds !== undefined) {
    if (
      !Array.isArray(companyIds) ||
      companyIds.length > MAX_PLATFORM_COMPANIES
    ) {
      throw new createError.BadRequest(ERROR_CODES.INVALID_OBJECT_ID);
    }
    companyIds.forEach(assertObjectId);
  }
  const list = periodMonths(from, to, now);

  const companiesQuery = queries.platformCompanies(shownStatuses);
  const found = await companiesQuery.model
    .find(companiesQuery.filter)
    .sort(companiesQuery.sort)
    .select(companiesQuery.select)
    .lean();
  const options = found.map(({ _id, name, status: state }) => ({
    id: String(_id),
    name,
    status: state,
  }));
  const wanted = companyIds ? new Set(companyIds) : null;
  const shown = wanted ? options.filter(({ id }) => wanted.has(id)) : options;

  const shownIds = shown.map(({ id }) => id);
  const rollupQuery = queries.platformRollups({
    from: list[0],
    to: list[list.length - 1],
    companyIds: shownIds,
  });
  const templatesQuery = queries.platformTemplates({ companyIds: shownIds });
  const [periodRows, templateRows] = shown.length
    ? await Promise.all(
        [rollupQuery, templatesQuery].map(({ model, filter, select }) =>
          model.find(filter).select(select).lean()
        )
      )
    : [[], []];
  const rows = [...periodRows, ...templateRows];
  const oldest = queries.oldestRollup();
  const oldestRow = await oldest.model
    .findOne(oldest.filter)
    .sort(oldest.sort)
    .select({ month: 1, _id: 0 })
    .lean();

  const byCompany = new Map(
    shown.map((company) => [
      company.id,
      {
        ...company,
        emails: 0,
        customBlocks: 0,
        activeUsers: 0,
        templates: 0,
      },
    ])
  );
  // The month of the figure kept for the metrics that are not summed.
  const keptMonth = new Map();
  let computedAt = null;
  // The oldest month with an emails rollup among those read. A run writes a
  // figure (a zero too) for every month it covers and every company, so a
  // month with none was never computed: it is not a month without emails.
  let historyFrom = null;
  rows.forEach((row) => {
    const company = byCompany.get(String(row._company));
    if (!company) return;
    if (!computedAt || row.computedAt > computedAt) computedAt = row.computedAt;
    if (row.metric === 'emails' && (!historyFrom || row.month < historyFrom)) {
      historyFrom = row.month;
    }
    if (row.metric === 'emails' || row.metric === 'customBlocks') {
      company[row.metric] += row.value;
    } else {
      const key = `${row._company}:${row.metric}`;
      if (!keptMonth.has(key) || row.month >= keptMonth.get(key)) {
        keptMonth.set(key, row.month);
        company[row.metric] = row.value;
      }
    }
  });
  const companies = [...byCompany.values()];
  const totalOf = (key) => companies.reduce((sum, row) => sum + row[key], 0);

  return {
    timezone: months.ACTIVITY_TIMEZONE,
    months: list,
    computedAt,
    // Whether the rollups reach back to the first month asked: false when
    // the older months were never computed (the backfill has not run).
    historyFrom,
    historyComplete: historyFrom !== null && historyFrom <= list[0],
    // The oldest month with a rollup, whatever the period: where "since the
    // start" begins here, and the first month the page can show.
    firstMonth: oldestRow ? oldestRow.month : null,
    companyOptions: options,
    companies,
    totals: {
      emails: totalOf('emails'),
      customBlocks: totalOf('customBlocks'),
      activeUsers: totalOf('activeUsers'),
      templates: totalOf('templates'),
    },
  };
}

/**
 * One page of the users of a company, newest account first, by keyset. A super
 * admin's list: the role, the last activity and whether the account is
 * deactivated, no more.
 *
 * @param {Object} params
 * @param {string} params.companyId a company id, as a string
 * @param {string} [params.cursor] the `nextCursor` of the previous page
 * @param {number} [params.limit=25] 1 to 100
 * @returns {Promise<{items: Array<{id: string, name: string, role: string, lastActivity: ?Date, isDeactivated: boolean}>, nextCursor: ?string}>}
 */
async function listCompanyUsers({
  companyId,
  cursor,
  limit = DEFAULT_PAGE_SIZE,
}) {
  const after = await checkedPageArguments({ companyId, cursor, limit });
  const found = await readPage(
    queries.companyUsersPage(companyId, after, limit + 1)
  );
  const rows = found.slice(0, limit);
  return {
    items: rows.map((row) => ({
      id: String(row._id),
      name: row.name || row.email || '',
      role: row.role || 'regular_user',
      lastActivity: row.lastActivity || null,
      isDeactivated: !!row.isDeactivated,
    })),
    nextCursor:
      found.length > limit
        ? encodeCursor({
            createdAt: rows[rows.length - 1]._id.getTimestamp(),
            _id: rows[rows.length - 1]._id,
          })
        : null,
  };
}

/**
 * Recomputes the rollups of the last two months now, as the nightly script
 * does (a super admin's forced refresh).
 *
 * @returns {Promise<{computedAt: Date}>} when the rollups were computed
 */
async function refreshRollups() {
  return rollups.recomputeRecentRollups();
}

module.exports = {
  getPlatformSummary,
  listCompanyUsers,
  refreshRollups,
};
