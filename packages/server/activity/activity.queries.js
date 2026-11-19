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
} = require('../common/models.common.js');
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

// Index: SignInEvent `{ _company, createdAt }`. A user is counted once a
// month: one group per user and month, then one per month.
function activeUsersSeries(companyId, from, to) {
  const inParis = (operator) => ({
    [operator]: { date: '$createdAt', timezone: ACTIVITY_TIMEZONE },
  });
  return {
    model: SignInEvents,
    pipeline: [
      {
        $match: {
          _company: toObjectId(companyId),
          createdAt: { $gte: from, $lt: to },
        },
      },
      {
        $group: {
          _id: {
            year: inParis('$year'),
            month: inParis('$month'),
            user: '$_user',
          },
        },
      },
      {
        $group: {
          _id: { year: '$_id.year', month: '$_id.month' },
          count: { $sum: 1 },
        },
      },
    ],
  };
}

// The oldest sign-in event of the company, whatever the period: the day the
// history starts. Index: SignInEvent `{ _company, createdAt }`.
const firstSignInEvent = (companyId) => ({
  model: SignInEvents,
  filter: { _company: toObjectId(companyId) },
  sort: { createdAt: 1 },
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
// entry. Index: Mailing `{ _company, createdAt, _id }` restricted to the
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
    select: 'name espIds createdAt',
  };
}

module.exports = {
  customBlocksPage,
  espExportsPage,
  emailsPage,
  emailsSeries,
  templatesAvailable,
  customBlocksSeries,
  activeUsersSeries,
  firstSignInEvent,
  templateOptions,
};
