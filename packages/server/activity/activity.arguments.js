'use strict';

/**
 * What the Activity services check of what they are given, and how they read
 * a page (ADR 0030): the period, the ids, the template of the company, the
 * page size and the keyset cursor. Shared by the Company view's service
 * (activity.service.js) and the Platform view's (activity.platform.service.js).
 */

const createError = require('http-errors');
const mongoose = require('mongoose');

const ERROR_CODES = require('../constant/error-codes.js');
const months = require('./activity.months.js');
const { Templates } = require('../common/models.common.js');

// The months of a period, or a refusal: the route checked it, a caller of the
// service gets the same answer. With no bound, the current month.
function periodMonths(from, to, now) {
  if (from === undefined && to === undefined) {
    return [months.monthOf(now)];
  }
  const problem = months.rangeProblem(from, to, now);
  if (problem) {
    throw new createError.BadRequest(
      {
        future: ERROR_CODES.ACTIVITY_PERIOD_IN_THE_FUTURE,
        tooLong: ERROR_CODES.ACTIVITY_PERIOD_TOO_LONG,
      }[problem] || ERROR_CODES.INVALID_ACTIVITY_PERIOD
    );
  }
  return months.monthsBetween(from, to);
}

// A string only: an object would be read by MongoDB as an operator.
function assertObjectId(value) {
  if (typeof value !== 'string' || !mongoose.isValidObjectId(value)) {
    throw new createError.BadRequest(ERROR_CODES.INVALID_OBJECT_ID);
  }
}

// The template must be one of the company: another company's template, or
// one that does not exist, is refused the same way, so that nothing is
// learnt about it.
async function assertOwnTemplate(companyId, templateId) {
  if (templateId === undefined) return;
  const owned = await Templates.exists({
    _id: templateId,
    _company: companyId,
  });
  if (!owned) throw new createError.NotFound(ERROR_CODES.TEMPLATE_NOT_FOUND);
}

const DEFAULT_PAGE_SIZE = 25;
const MAX_PAGE_SIZE = 100;
const OBJECT_ID = /^[0-9a-f]{24}$/;

// A cursor is the (createdAt, id) of the last row of a page, opaque to the
// client. Only the exact shape the service issues is read back: anything else
// is refused, never handed to MongoDB.
function encodeCursor({ createdAt, _id }) {
  const text = JSON.stringify({ t: createdAt.getTime(), i: String(_id) });
  return Buffer.from(text).toString('base64url');
}

function decodeCursor(cursor) {
  const refuse = () =>
    new createError.BadRequest(ERROR_CODES.INVALID_ACTIVITY_CURSOR);
  if (typeof cursor !== 'string') throw refuse();
  let value;
  try {
    value = JSON.parse(Buffer.from(cursor, 'base64url').toString('utf8'));
  } catch (error) {
    throw refuse();
  }
  const { t, i } = value || {};
  if (
    !value ||
    !Number.isSafeInteger(t) ||
    Number.isNaN(new Date(t).getTime()) ||
    typeof i !== 'string' ||
    !OBJECT_ID.test(i) ||
    Object.keys(value).length !== 2
  ) {
    throw refuse();
  }
  return { createdAt: new Date(t), id: i };
}

// What the lists of a company share: the ids, the page size and the cursor
// are checked, the template must be one of the company.
async function checkedPageArguments({ companyId, templateId, cursor, limit }) {
  assertObjectId(companyId);
  if (templateId !== undefined) assertObjectId(templateId);
  if (!Number.isInteger(limit) || limit < 1 || limit > MAX_PAGE_SIZE) {
    throw new createError.BadRequest(ERROR_CODES.INVALID_PAGE_SIZE);
  }
  const after = cursor === undefined ? null : decodeCursor(cursor);
  await assertOwnTemplate(companyId, templateId);
  return after;
}

// One more than asked: its presence says there is a next page.
async function readPage(query) {
  return query.model
    .find(query.filter)
    .sort(query.sort)
    .limit(query.limit)
    .select(query.select)
    .lean();
}

module.exports = {
  DEFAULT_PAGE_SIZE,
  MAX_PAGE_SIZE,
  OBJECT_ID,
  periodMonths,
  assertObjectId,
  assertOwnTemplate,
  encodeCursor,
  decodeCursor,
  checkedPageArguments,
  readPage,
};
