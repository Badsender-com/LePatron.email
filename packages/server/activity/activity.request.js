'use strict';

/**
 * What a request of the Activity routes asks for, read and checked before
 * anything reads the database: the company (its scope checked apart from the
 * capability, ADR 0004), the period, the filters and the page. Shared by the
 * lists (activity.controller.js) and their CSV exports
 * (activity.export.controller.js), so both read a request alike.
 */

const createError = require('http-errors');
const mongoose = require('mongoose');

const ERROR_CODES = require('../constant/error-codes.js');
const permissions = require('../account/permissions.js');
const { CAPABILITIES } = require('../../shared/access/roles.js');
const months = require('./activity.months.js');
const {
  PLATFORM_STATUSES,
  DEFAULT_PLATFORM_STATUSES: DEFAULT_STATUSES,
} = require('./activity.queries.js');

/**
 * The company a Company view request reads. Scope is checked apart from the
 * capability (ADR 0004): a company admin and a tech admin read their own
 * company, whatever the query names; whoever holds `activity.read-platform`
 * (a super admin, the bootstrap account) names one with `companyId`, the
 * Platform view's filter: the page does not read the selected company of
 * ADR 0002, so none named is refused.
 *
 * @param {Object} req
 * @returns {string} a company id
 */
function companyIdOf(req) {
  const { user, query } = req;
  const { companyId } = query;
  // A company is named by its id: an object (`companyId[$ne]=`) or a value
  // that is not an id is refused before anything reads it.
  if (
    companyId !== undefined &&
    (typeof companyId !== 'string' || !mongoose.isValidObjectId(companyId))
  ) {
    throw new createError.BadRequest(ERROR_CODES.INVALID_OBJECT_ID);
  }
  if (permissions.can(user, CAPABILITIES.ACTIVITY_READ_PLATFORM)) {
    if (!companyId) {
      throw new createError.BadRequest(ERROR_CODES.GROUP_NOT_FOUND);
    }
    if (!permissions.canAccessGroup(user, companyId)) {
      throw new createError.Forbidden(ERROR_CODES.FORBIDDEN_RESOURCE_OR_ACTION);
    }
    return companyId;
  }
  const ownId = permissions.groupIdOf(user);
  if (!ownId) throw new createError.BadRequest(ERROR_CODES.GROUP_NOT_FOUND);
  return String(ownId);
}

/**
 * The period of a request: `from` and `to`, two months 'YYYY-MM' of Paris, both
 * included. Neither is the current month. One without the other, a malformed
 * month, a range that ends before it starts, that reaches into the future or
 * that holds more than 240 months is refused.
 *
 * @param {Object} query
 * @returns {{from: string, to: string}}
 */
function periodOf({ from, to }) {
  if (from === undefined && to === undefined) {
    const current = months.monthOf(new Date());
    return { from: current, to: current };
  }
  const problem = months.rangeProblem(from, to);
  const refuse = {
    format: ERROR_CODES.INVALID_ACTIVITY_PERIOD,
    order: ERROR_CODES.INVALID_ACTIVITY_PERIOD,
    future: ERROR_CODES.ACTIVITY_PERIOD_IN_THE_FUTURE,
    tooLong: ERROR_CODES.ACTIVITY_PERIOD_TOO_LONG,
  };
  if (problem) throw new createError.BadRequest(refuse[problem]);
  return { from, to };
}

// A template is named by its id, a string: an object is refused.
function templateIdOf({ templateId }) {
  if (templateId === undefined || templateId === '') return undefined;
  if (typeof templateId !== 'string' || !mongoose.isValidObjectId(templateId)) {
    throw new createError.BadRequest(ERROR_CODES.INVALID_OBJECT_ID);
  }
  return templateId;
}

const DEFAULT_PAGE_SIZE = 25;
const MAX_PLATFORM_COMPANIES = 200;

// A month is `YYYY-MM`, a string.
function monthOf({ month }) {
  if (typeof month !== 'string' || !/^\d{4}-(0[1-9]|1[0-2])$/.test(month)) {
    throw new createError.BadRequest(ERROR_CODES.INVALID_ACTIVITY_MONTH);
  }
  return month;
}

// A cursor is an opaque string; the service decides whether it issued it.
function cursorOf({ cursor }) {
  if (cursor === undefined || cursor === '') return undefined;
  if (typeof cursor !== 'string') {
    throw new createError.BadRequest(ERROR_CODES.INVALID_ACTIVITY_CURSOR);
  }
  return cursor;
}

// A page size is a whole number in digits; the service bounds it (1 to 100).
function limitOf({ limit }) {
  if (limit === undefined) return DEFAULT_PAGE_SIZE;
  if (typeof limit !== 'string' || !/^\d{1,3}$/.test(limit)) {
    throw new createError.BadRequest(ERROR_CODES.INVALID_PAGE_SIZE);
  }
  return Number(limit);
}

// What the logs of a request are the logs of: the company of the request.
function logScopeOf(req) {
  return { companyId: companyIdOf(req) };
}

// `status` lists statuses a company can have: separated by commas, or the
// parameter repeated. Strings only, each one a known status; none is the
// default (the active companies alone).
function statusesOf({ status }) {
  if (status === undefined || status === '') return DEFAULT_STATUSES;
  const parts = [].concat(status);
  if (parts.some((part) => typeof part !== 'string')) {
    throw new createError.BadRequest(ERROR_CODES.INVALID_ACTIVITY_STATUS);
  }
  const statuses = [
    ...new Set(parts.flatMap((part) => part.split(','))),
  ].filter(Boolean);
  if (!statuses.every((value) => PLATFORM_STATUSES.includes(value))) {
    throw new createError.BadRequest(ERROR_CODES.INVALID_ACTIVITY_STATUS);
  }
  // A list that names nothing is the default, never every company.
  return statuses.length ? statuses : DEFAULT_STATUSES;
}

// The companies named: ids separated by commas, or the parameter repeated.
// Strings only: an object would be read by MongoDB as an operator.
function companyIdsOf({ companyIds }) {
  if (companyIds === undefined || companyIds === '') return undefined;
  const parts = [].concat(companyIds);
  if (parts.some((part) => typeof part !== 'string')) {
    throw new createError.BadRequest(ERROR_CODES.INVALID_OBJECT_ID);
  }
  const ids = parts.flatMap((part) => part.split(',')).filter(Boolean);
  if (
    ids.length > MAX_PLATFORM_COMPANIES ||
    !ids.every((id) => mongoose.isValidObjectId(id))
  ) {
    throw new createError.BadRequest(ERROR_CODES.INVALID_OBJECT_ID);
  }
  return ids;
}

function platformFiltersOf({ query }) {
  return {
    companyIds: companyIdsOf(query),
    statuses: statusesOf(query),
    ...periodOf(query),
  };
}

// The company whose users are listed: named, an id, one the caller may reach.
function usersCompanyIdOf({ query, user }) {
  const { companyId } = query;
  if (typeof companyId !== 'string' || !mongoose.isValidObjectId(companyId)) {
    throw new createError.BadRequest(ERROR_CODES.INVALID_OBJECT_ID);
  }
  if (!permissions.canAccessGroup(user, companyId)) {
    throw new createError.Forbidden(ERROR_CODES.FORBIDDEN_RESOURCE_OR_ACTION);
  }
  return companyId;
}

module.exports = {
  companyIdOf,
  periodOf,
  templateIdOf,
  monthOf,
  cursorOf,
  limitOf,
  logScopeOf,
  platformFiltersOf,
  usersCompanyIdOf,
};
