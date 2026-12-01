'use strict';

/**
 * The queries of the Activity module (ADR 0030), as data: each one is the
 * model and the pipeline (or filter) it runs, so the service runs them and
 * the tests `explain` them. Every query matches on the company first, then
 * the date, so the compound index serves it, and groups by Paris month with
 * `$year` and `$month` and their `timezone` option (no `$dateTrunc`, which
 * MongoDB 4.0 lacks).
 */

const mongoose = require('mongoose');

const {
  Mailings,
  Templates,
  PersonalizedBlocks,
  SignInEvents,
  Comments,
  Users,
  Logs,
  Groups,
  Rollups,
} = require('../common/models.common.js');
const { ROLLUP_METRICS } = require('./rollup.schema.js');
const CompanyStatus = require('../group/status.js');
const months = require('./activity.months.js');

const { ACTIVITY_TIMEZONE } = months;

const toObjectId = (id) =>
  id instanceof mongoose.Types.ObjectId ? id : new mongoose.Types.ObjectId(id);

// Counts the documents of a company created in [from, to), by Paris month.
function monthlyCount(model, companyField, companyId, from, to, extra = {}) {
  const inParis = (operator) => ({
    [operator]: { date: '$createdAt', timezone: ACTIVITY_TIMEZONE },
  });
  return {
    model,
    pipeline: [
      {
        $match: {
          [companyField]: toObjectId(companyId),
          createdAt: { $gte: from, $lt: to },
          ...extra,
        },
      },
      {
        $group: {
          _id: { year: inParis('$year'), month: inParis('$month') },
          count: { $sum: 1 },
        },
      },
    ],
  };
}

// Counts the documents of a company created in [from, to), a single Paris
// month, by Paris day of the month: at most 31 groups.
function dailyCount(model, companyField, companyId, from, to, extra = {}) {
  return {
    model,
    pipeline: [
      {
        $match: {
          [companyField]: toObjectId(companyId),
          createdAt: { $gte: from, $lt: to },
          ...extra,
        },
      },
      {
        $group: {
          _id: {
            day: {
              $dayOfMonth: { date: '$createdAt', timezone: ACTIVITY_TIMEZONE },
            },
          },
          count: { $sum: 1 },
        },
      },
    ],
  };
}

// The emails of a company, one month, by day: the same match as the monthly
// series (so the same index, `{ _company, createdAt }` or, with a template,
// `{ _company, _wireframe, createdAt }`), the month bounding the date.
const emailsDaily = (companyId, from, to, templateId) =>
  dailyCount(
    Mailings,
    '_company',
    companyId,
    from,
    to,
    templateId ? { _wireframe: toObjectId(templateId) } : {}
  );

// Index: Mailing `{ _company, createdAt }`, or, for the emails made from a
// template (`_wireframe`), `{ _company, _wireframe, createdAt }`. A mailing
// with no company is never matched: it is ignored by every figure; one whose
// template was deleted is counted when no template is asked, and by no
// template.
const emailsSeries = (companyId, from, to, templateId) =>
  monthlyCount(
    Mailings,
    '_company',
    companyId,
    from,
    to,
    templateId ? { _wireframe: toObjectId(templateId) } : {}
  );

// The templates available to the company: the ones that belong to it, which
// is also what the app lists for it (a super admin adds them; the schema has no
// deleted or archived state). A count of now, no period. Index: Template
// `{ _company, createdAt }`, its first key.
const templatesAvailable = (companyId) => ({
  model: Templates,
  filter: { _company: toObjectId(companyId) },
});

// Index: PersonalizedBlock `{ _group, createdAt, _template }` (`_group` is the
// company). A template narrows the blocks: it is matched after the date, the
// third key of the same index.
const customBlocksSeries = (companyId, from, to, templateId) =>
  monthlyCount(
    PersonalizedBlocks,
    '_group',
    companyId,
    from,
    to,
    templateId ? { _template: toObjectId(templateId) } : {}
  );

// The sources of an active user (ADR 0030): a sign-in, or something created or
// written in the month: an email, a custom block, a comment or a review
// decision. Each source is one bounded query on its own index, that gives the
// distinct users of a Paris month (one group per user and month); the service
// takes the union by month, so that a user counts once whatever the number of
// sources they appear in. What is not a source: the calls to an ESP (`Log`),
// the edit of an email (only the date of the last save is stored, not who
// saved), the opening of anything.
//
// Indexes: SignInEvent `{ _company, createdAt, _user }`, Mailing `{ _company,
// createdAt, _user }`, PersonalizedBlock `{ _group, createdAt, _user }`,
// Comment `{ _company, createdAt, _author, isDeleted }`: the match and the
// group read the index alone, no document is fetched.
function activeUsersSources(companyId, from, to) {
  const inParis = (operator) => ({
    [operator]: { date: '$createdAt', timezone: ACTIVITY_TIMEZONE },
  });
  const source = (name, model, companyField, userField, extra = {}) => ({
    name,
    model,
    pipeline: [
      {
        $match: {
          [companyField]: toObjectId(companyId),
          createdAt: { $gte: from, $lt: to },
          // A document with no author is nobody's activity.
          [userField]: { $ne: null },
          ...extra,
        },
      },
      {
        $group: {
          _id: {
            year: inParis('$year'),
            month: inParis('$month'),
            user: '$' + userField,
          },
        },
      },
    ],
  });
  return [
    source('signIns', SignInEvents, '_company', '_user'),
    source('emails', Mailings, '_company', '_user'),
    source('customBlocks', PersonalizedBlocks, '_group', '_user'),
    // A deleted comment is gone from the figures.
    source('comments', Comments, '_company', '_author', {
      isDeleted: { $ne: true },
    }),
  ];
}

// The oldest sign-in event of the company, whatever the period: the day the
// history starts. Index: SignInEvent `{ _company, createdAt }`.
const firstSignInEvent = (companyId) => ({
  model: SignInEvents,
  filter: { _company: toObjectId(companyId) },
  sort: { createdAt: 1 },
});

// The oldest document of the company in each source that dates its activity
// (an email, a custom block, a comment), whatever the period: the first month
// with data. Each is one read of an index, in order, that stops at its first
// key and fetches nothing (the date alone is asked, which the index holds):
// Mailing `{ _company, createdAt }`, PersonalizedBlock `{ _group, createdAt }`,
// Comment `{ _company, createdAt }` (first keys of the indexes above).
const firstActivity = (companyId) =>
  [
    [Mailings, '_company'],
    [PersonalizedBlocks, '_group'],
    [Comments, '_company'],
  ].map(([model, field]) => ({
    model,
    filter: { [field]: toObjectId(companyId) },
  }));

// The oldest rollup of the emails, any company: the first month the Platform
// view can show. Index: Rollup `{ month, metric }`, read in order from its
// first key until a row of the emails.
const oldestRollup = () => ({
  model: Rollups,
  filter: { metric: ROLLUP_METRICS.EMAILS },
  sort: { month: 1 },
});

// The templates of the company, to filter on. Index: Template
// `{ _company, createdAt }`.
const templateOptions = (companyId) => ({
  model: Templates,
  filter: { _company: toObjectId(companyId) },
  sort: { createdAt: 1 },
});

// One page of the emails created in a Paris month, newest first, `_id` breaking
// the ties so that the order is total: the cursor is the (createdAt, _id) of
// the last row, and the next page is what sorts after it (keyset, no skip).
// Index: Mailing `{ _company, createdAt }` (or `{ _company, _wireframe,
// createdAt }` for a template) bounds the month; `_id` is only compared
// within the rows that share a createdAt.
//
// @param {?{createdAt: Date, id: string}} cursor the last row of the previous page
function emailsPage(companyId, month, cursor, limit, templateId) {
  const from = months.startOfMonth(month);
  const to = months.startOfMonth(months.addMonths(month));
  const filter = {
    _company: toObjectId(companyId),
    createdAt: { $gte: from, $lt: to },
  };
  if (templateId) filter._wireframe = toObjectId(templateId);
  if (cursor) filter.$or = afterCursor(cursor);
  return {
    model: Mailings,
    filter,
    sort: { createdAt: -1, _id: -1 },
    limit,
    select: 'name author _user _wireframe _workspace _parentFolder createdAt',
  };
}

// Keyset condition shared by the lists newest first: what sorts after the
// last row of the previous page.
function afterCursor(cursor) {
  return [
    { createdAt: { $lt: cursor.createdAt } },
    { createdAt: cursor.createdAt, _id: { $lt: toObjectId(cursor.id) } },
  ];
}

// One page of the custom blocks of a company (`_group`), newest first, `_id`
// breaking the ties. A template narrows them. The block's `content` is never
// read: the list shows names, not markup. Index: PersonalizedBlock
// `{ _group, createdAt, _template }` bounds the company and the keyset, the
// template is matched on its third key. `_id` is not in that index, so the
// sort is made in memory over the blocks of one company after the cursor: a
// company has tens or hundreds of blocks, not thousands, and no index is
// added for it.
//
// @param {?{createdAt: Date, id: string}} cursor the last row of the previous page
function customBlocksPage(companyId, templateId, cursor, limit) {
  const filter = { _group: toObjectId(companyId) };
  if (templateId) filter._template = toObjectId(templateId);
  if (cursor) filter.$or = afterCursor(cursor);
  return {
    model: PersonalizedBlocks,
    filter,
    sort: { createdAt: -1, _id: -1 },
    limit,
    select: 'name category _template _user createdAt',
  };
}

// One page of the emails of a company that were exported to an ESP, newest
// first (by creation: the export reference stores no date). An export is an
// entry of the email's `espIds`: the page holds `limit` emails and a row per
// entry. Only the small fields the list shows are read: the name, the author
// (the account and the name stored on the email), the template (the id and
// the name stored on the email) and the exports; never `data` or the preview. Index: Mailing `{ _company, createdAt, _id }` restricted to the
// emails with an export (a partial index on `espIds.0`), so that the page
// reads exported emails only, however many other emails the company has.
//
// @param {?{createdAt: Date, id: string}} cursor the last row of the previous page
function espExportsPage(companyId, cursor, limit) {
  const filter = {
    _company: toObjectId(companyId),
    'espIds.0': { $exists: true },
  };
  if (cursor) filter.$or = afterCursor(cursor);
  return {
    model: Mailings,
    filter,
    sort: { createdAt: -1, _id: -1 },
    limit,
    select: 'name author _user _wireframe wireframe espIds createdAt',
  };
}

// The most users read for one company. A company has tens, at most a few
// hundred users (nothing in the app caps it): the bound keeps the `$in` of the
// logs finite, and an account beyond it would have its oldest users' logs
// missing from the list, not a failing page.
const MAX_COMPANY_USERS = 2000;

// The ids of the users of a company, deactivated ones included: their logs are
// still the company's. Index: User `{ _company }`.
const companyUsers = (companyId) => ({
  model: Users,
  filter: { _company: toObjectId(companyId) },
  select: '_id',
  limit: MAX_COMPANY_USERS,
});

// The users a single log query names. MongoDB merges the ordered scans of an
// `$in` into one sorted stream only up to 200 of them (`internalQueryMaxScansToExplode`);
// past that it sorts every log of those users in memory. A company with more
// users is read in chunks of this size and the pages are merged by the
// service: at most MAX_COMPANY_USERS / 100 = 20 small queries.
const USERS_PER_LOG_QUERY = 100;

const LOG_SELECT = 'responseStatus response createdAt';

// One page of the call log of some users, newest first, `_id` breaking the
// ties (keyset, as the other lists). The company is not on a log: it is read
// through its users, so `userIds` are the ids of the users of one company and
// nothing else. The stored `query` (the request, with its headers) is not
// selected. Index: Log `{ _user, createdAt, _id }`: the `$in` is a merge of
// ordered scans, one per user, so the page needs no sort in memory, for up to
// USERS_PER_LOG_QUERY users: more are split by the caller.
//
// @param {string[]} userIds
// @param {?{createdAt: Date, id: string}} cursor the last row of the previous page
function logsPage(userIds, cursor, limit) {
  const filter = { _user: { $in: userIds.map(toObjectId) } };
  if (cursor) filter.$or = afterCursor(cursor);
  return {
    model: Logs,
    filter,
    sort: { createdAt: -1, _id: -1 },
    limit,
    select: LOG_SELECT,
  };
}

// The same for the logs with no user: errors written without a user (the platform account has none; older errors).
// Index: the same, `_user: null` is its first key.
function logsWithoutUserPage(cursor, limit) {
  const filter = { _user: null };
  if (cursor) filter.$or = afterCursor(cursor);
  return {
    model: Logs,
    filter,
    sort: { createdAt: -1, _id: -1 },
    limit,
    select: LOG_SELECT,
  };
}

// The statuses a company can have, as the model defines them: the Platform
// view's status filter offers these and no other value.
const PLATFORM_STATUSES = Object.freeze(Object.values(CompanyStatus));
// Shown when the filter names none: the companies that are in use for real.
const DEFAULT_PLATFORM_STATUSES = Object.freeze([CompanyStatus.ACTIVE]);

// The companies the Platform view lists, by name, with one of the statuses
// asked. The unique index on the name serves the sort; the status is checked
// on the documents it reads (a few hundred companies in all, one small
// document each).
function platformCompanies(statuses) {
  return {
    model: Groups,
    filter: { status: { $in: statuses } },
    sort: { name: 1 },
    select: 'name status',
  };
}

const PERIOD_METRICS = Object.values(ROLLUP_METRICS).filter(
  (metric) => metric !== ROLLUP_METRICS.TEMPLATES
);

// The templates total is a figure of now, stored on the month a run made it:
// the period of the page does not apply, the latest one does. Index: Rollup
// `{ _company, metric, month }`.
function platformTemplates({ companyIds }) {
  return {
    model: Rollups,
    filter: {
      metric: ROLLUP_METRICS.TEMPLATES,
      _company: { $in: companyIds.map(toObjectId) },
    },
    select: '_company metric month value computedAt',
  };
}

// The rollups of a range of months, every company or the ones named. Index:
// Rollup `{ month, metric }`, the range on the month then the metrics.
function platformRollups({ from, to, companyIds }) {
  const filter = {
    month: { $gte: from, $lte: to },
    metric: { $in: PERIOD_METRICS },
  };
  if (companyIds) filter._company = { $in: companyIds.map(toObjectId) };
  return {
    model: Rollups,
    filter,
    select: '_company metric month value computedAt',
  };
}

// One page of the users of a company, newest account first. The id is the
// order: an ObjectId starts with the time it was made, so the cursor needs no
// date of the account. Index: User `{ _company }`; the sort is made in memory
// over the users of one company (tens, at most MAX_COMPANY_USERS).
//
// @param {?{id: string}} cursor the last row of the previous page
function companyUsersPage(companyId, cursor, limit) {
  const filter = { _company: toObjectId(companyId) };
  if (cursor) filter._id = { $lt: toObjectId(cursor.id) };
  return {
    model: Users,
    filter,
    sort: { _id: -1 },
    limit,
    select: 'name email role lastActivity isDeactivated',
  };
}

module.exports = {
  PLATFORM_STATUSES,
  DEFAULT_PLATFORM_STATUSES,
  platformCompanies,
  platformRollups,
  platformTemplates,
  companyUsersPage,
  MAX_COMPANY_USERS,
  USERS_PER_LOG_QUERY,
  companyUsers,
  logsPage,
  logsWithoutUserPage,
  customBlocksPage,
  espExportsPage,
  emailsPage,
  emailsSeries,
  emailsDaily,
  templatesAvailable,
  customBlocksSeries,
  activeUsersSources,
  firstSignInEvent,
  firstActivity,
  oldestRollup,
  templateOptions,
};
