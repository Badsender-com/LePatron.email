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

const { Mailings, Templates } = require('../common/models.common.js');
const { ACTIVITY_TIMEZONE } = require('./activity.months.js');

const toObjectId = (id) =>
  id instanceof mongoose.Types.ObjectId ? id : new mongoose.Types.ObjectId(id);

// Counts the documents of a company created in [from, to), by Paris month.
function monthlyCount(model, companyField, companyId, from, to) {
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

// Index: Mailing `{ _company, createdAt }`. A mailing with no company is
// never matched: it is ignored by every figure.
const emailsSeries = (companyId, from, to) =>
  monthlyCount(Mailings, '_company', companyId, from, to);

// Index: Template `{ _company, createdAt }`.
const templatesSeries = (companyId, from, to) =>
  monthlyCount(Templates, '_company', companyId, from, to);

module.exports = { emailsSeries, templatesSeries };
