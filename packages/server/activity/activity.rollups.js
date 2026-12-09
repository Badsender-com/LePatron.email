'use strict';

/**
 * The rollups of the Activity page (ADR 0030): one document per company,
 * metric and Paris month, so that the Platform view reads small documents
 * instead of scanning every company's emails.
 *
 * Every figure is computed by the live queries of `activity.queries.js`, the
 * ones the Company view runs, so that a rollup and the live view cannot
 * diverge. Writing is an upsert on (company, metric, month): running it again
 * rewrites the same documents, never adds one.
 */

const months = require('./activity.months.js');
const queries = require('./activity.queries.js');
const { activeUsersByMonth } = require('./activity.active-users.js');
const { firstMonthOf } = require('./activity.first-month.js');
const { ROLLUP_METRICS: M } = require('./rollup.schema.js');
const {
  Mailings,
  Templates,
  PersonalizedBlocks,
  SignInEvents,
  Comments,
  Rollups,
} = require('../common/models.common.js');

// The months the nightly run recomputes: the previous one (a late figure, a
// sign-in near midnight) and the current one.
const RECOMPUTED_MONTHS = 2;

const ALL_METRICS = [M.EMAILS, M.TEMPLATES, M.CUSTOM_BLOCKS, M.ACTIVE_USERS];
// What the past can give: a template count is a total of now, nothing else.
// The active users of the past come from what was created or written then
// (and from the sign-in journal, for the months it holds).
const BACKFILLABLE_METRICS = [M.EMAILS, M.CUSTOM_BLOCKS, M.ACTIVE_USERS];

// The companies that own something to count. Each `distinct` reads the first
// key of an index (`_company`, or `_group` for a block).
async function companyIds() {
  const lists = await Promise.all([
    Mailings.distinct('_company'),
    Templates.distinct('_company'),
    PersonalizedBlocks.distinct('_group'),
    SignInEvents.distinct('_company'),
    Comments.distinct('_company'),
  ]);
  return [...new Set(lists.flat().filter(Boolean).map(String))].sort((a, b) =>
    a.localeCompare(b)
  );
}

// The rows of a monthly count as { 'YYYY-MM': count }.
async function countByMonth({ model, pipeline }) {
  const rows = await model.aggregate(pipeline);
  return Object.fromEntries(
    rows.map(({ _id: { year, month }, count }) => [
      `${year}-${String(month).padStart(2, '0')}`,
      count,
    ])
  );
}

// How many companies are computed at once: a few queries each, so a handful
// in parallel shortens a run without crowding the database.
const COMPANIES_IN_PARALLEL = 4;

// The monthly counts of one company, metric by metric.
async function countsOf(company, metrics, from, to) {
  const counts = {};
  if (metrics.includes(M.EMAILS)) {
    counts[M.EMAILS] = await countByMonth(
      queries.emailsSeries(company, from, to)
    );
  }
  if (metrics.includes(M.CUSTOM_BLOCKS)) {
    counts[M.CUSTOM_BLOCKS] = await countByMonth(
      queries.customBlocksSeries(company, from, to)
    );
  }
  if (metrics.includes(M.ACTIVE_USERS)) {
    counts[M.ACTIVE_USERS] = await activeUsersByMonth(company, from, to);
  }
  return counts;
}

// The upserts of one company's rollups.
async function operationsOf(
  company,
  { list, metrics, templatesMonth, from, to, computedAt }
) {
  const operations = [];
  const push = (metric, month, value) =>
    operations.push({
      updateOne: {
        filter: { _company: company, metric, month },
        update: { $set: { value, computedAt } },
        upsert: true,
      },
    });
  const counts = await countsOf(company, metrics, from, to);
  for (const [metric, byMonth] of Object.entries(counts)) {
    for (const month of list) push(metric, month, byMonth[month] || 0);
  }
  if (metrics.includes(M.TEMPLATES) && templatesMonth) {
    const available = queries.templatesAvailable(company);
    push(
      M.TEMPLATES,
      templatesMonth,
      await available.model.countDocuments(available.filter)
    );
  }
  return operations;
}

/**
 * Recomputes the rollups of some months and upserts them, a few companies at
 * a time (`COMPANIES_IN_PARALLEL`).
 *
 * @param {Object} params
 * @param {string[]} params.months consecutive months, 'YYYY-MM'
 * @param {string[]} [params.metrics] defaults to every metric
 * @param {string} [params.templatesMonth] the month the templates total is
 *   stored on; none is stored when omitted
 * @param {Date} [params.now] the `computedAt` stamp of the whole run
 * @returns {Promise<{computedAt: Date, written: number}>}
 */
async function computeRollups({
  months: list,
  metrics = ALL_METRICS,
  templatesMonth,
  now = new Date(),
}) {
  const context = {
    list,
    metrics,
    templatesMonth,
    computedAt: now,
    from: months.startOfMonth(list[0]),
    to: months.startOfMonth(months.addMonths(list[list.length - 1])),
  };
  const companies = await companyIds();
  const operations = [];
  for (let i = 0; i < companies.length; i += COMPANIES_IN_PARALLEL) {
    const batch = companies.slice(i, i + COMPANIES_IN_PARALLEL);
    const results = await Promise.all(
      batch.map((company) => operationsOf(company, context))
    );
    operations.push(...results.flat());
  }
  if (operations.length) await writeOperations(operations);
  return { computedAt: now, written: operations.length };
}

// An upsert that loses a race with another run (the nightly job and a forced
// refresh overlapping) can fail on the unique index with a duplicate key on
// MongoDB 4.0: the document exists by now, so the same upserts are retried once
// and update it.
async function writeOperations(operations) {
  try {
    await Rollups.bulkWrite(operations);
  } catch (error) {
    if (error?.code !== 11000 && !/E11000/.test(error?.message || '')) {
      throw error;
    }
    await Rollups.bulkWrite(operations);
  }
}

/**
 * The nightly run, and the super admin's forced refresh: the last two months,
 * every metric.
 *
 * @param {Object} [params]
 * @param {Date} [params.now]
 * @returns {Promise<{computedAt: Date}>}
 */
async function recomputeRecentRollups({ now = new Date() } = {}) {
  const { computedAt } = await computeRollups({
    months: months.lastMonths(RECOMPUTED_MONTHS, now),
    templatesMonth: months.monthOf(now),
    now,
  });
  return { computedAt };
}

/**
 * The first month that holds an email, a custom block or a comment, of any
 * company: where a backfill of the whole history starts.
 *
 * @returns {Promise<?string>} 'YYYY-MM', or null when nothing exists yet
 */
async function oldestDataMonth() {
  const firsts = [];
  for (const company of await companyIds()) {
    const first = await firstMonthOf(company);
    if (first) firsts.push(first);
  }
  return firsts.sort((a, b) => a.localeCompare(b))[0] || null;
}

/**
 * The rollups of a past range: emails and custom blocks only.
 *
 * @param {Object} params
 * @param {string} params.from 'YYYY-MM'
 * @param {string} params.to 'YYYY-MM', not before `from`, at most 240 months
 * @returns {Promise<{computedAt: Date, months: string[]}>}
 */
async function backfillRollupRange({ from, to }) {
  const problem = months.rangeProblem(from, to);
  if (problem === 'tooLong') {
    throw new RangeError(
      `A backfill covers at most ${months.MAX_MONTHS} months, not ${from} to ${to}`
    );
  }
  if (problem) {
    throw new RangeError(`The range ${from} to ${to} is not valid: ${problem}`);
  }
  const list = [];
  for (let month = from; month <= to; month = months.addMonths(month)) {
    list.push(month);
    if (list.length > months.MAX_MONTHS) break;
  }
  if (list.length > months.MAX_MONTHS) {
    throw new RangeError(
      `A backfill covers at most ${months.MAX_MONTHS} months, not ${from} to ${to}`
    );
  }
  if (!list.length || list[list.length - 1] !== to) {
    throw new RangeError(`The range ${from} to ${to} ends before it starts`);
  }
  const { computedAt } = await computeRollups({
    months: list,
    metrics: BACKFILLABLE_METRICS,
  });
  return { computedAt, months: list };
}

module.exports = {
  RECOMPUTED_MONTHS,
  computeRollups,
  recomputeRecentRollups,
  backfillRollupRange,
  oldestDataMonth,
};
