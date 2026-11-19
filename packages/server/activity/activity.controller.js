'use strict';

const asyncHandler = require('express-async-handler');
const createError = require('http-errors');
const mongoose = require('mongoose');

const ERROR_CODES = require('../constant/error-codes.js');
const permissions = require('../account/permissions.js');
const { selectedGroupIdOf } = require('../account/request-scope.js');
const { CAPABILITIES } = require('../../shared/access/roles.js');
const { MAX_MONTHS, DEFAULT_MONTHS } = require('./activity.months.js');
const service = require('./activity.service.js');
const {
  PLATFORM_STATUSES,
  DEFAULT_PLATFORM_STATUSES: DEFAULT_STATUSES,
} = require('./activity.queries.js');
const { logView } = require('./activity.logs.js');

module.exports = {
  getCompanySummary: asyncHandler(getCompanySummary),
  getCompanyEmails: asyncHandler(getCompanyEmails),
  getCompanyCustomBlocks: asyncHandler(getCompanyCustomBlocks),
  getCompanyEspExports: asyncHandler(getCompanyEspExports),
  getCompanyLogs: asyncHandler(getCompanyLogs),
  getPlatformSummary: asyncHandler(getPlatformSummary),
  getPlatformUsers: asyncHandler(getPlatformUsers),
  refreshRollups: asyncHandler(refreshRollups),
};

/**
 * The company a Company view request reads. Scope is checked apart from the
 * capability (ADR 0004): a company admin and a tech admin read their own
 * company, whatever the query names; whoever holds `activity.read-platform`
 * (a super admin, the bootstrap account) names one, and by default reads the
 * company it selected (ADR 0002), the Platform view being a later ticket.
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
    const id = companyId || selectedGroupIdOf(user);
    if (!id) throw new createError.BadRequest(ERROR_CODES.GROUP_NOT_FOUND);
    if (!permissions.canAccessGroup(user, id)) {
      throw new createError.Forbidden(ERROR_CODES.FORBIDDEN_RESOURCE_OR_ACTION);
    }
    return String(id);
  }
  const ownId = permissions.groupIdOf(user);
  if (!ownId) throw new createError.BadRequest(ERROR_CODES.GROUP_NOT_FOUND);
  return String(ownId);
}

function periodOf({ months }) {
  if (months === undefined) return undefined;
  const period = typeof months === 'string' && /^\d{1,3}$/.test(months);
  const value = period ? Number(months) : NaN;
  if (!Number.isInteger(value) || value < 1 || value > MAX_MONTHS) {
    throw new createError.BadRequest(ERROR_CODES.INVALID_ACTIVITY_PERIOD);
  }
  return value;
}

// A template is named by its id, a string: an object is refused.
function templateIdOf({ templateId }) {
  if (templateId === undefined || templateId === '') return undefined;
  if (typeof templateId !== 'string' || !mongoose.isValidObjectId(templateId)) {
    throw new createError.BadRequest(ERROR_CODES.INVALID_OBJECT_ID);
  }
  return templateId;
}

/**
 * @api {get} /activity/company/summary monthly figures of a company
 * @apiPermission activity.read
 * @apiName GetActivityCompanySummary
 * @apiGroup Activity
 *
 * @apiParam {String} [companyId] a super admin names the company; anyone else
 *   reads their own, whatever is sent
 * @apiParam {String} [templateId] narrows the emails and the custom blocks to a template of the company
 * @apiParam {Number{1-24}} [months=12] the period, the current month last
 * @apiSuccess {String} timezone the timezone of the months (Europe/Paris)
 * @apiSuccess {Object[]} months one row per month, oldest first
 * @apiSuccess {String} months.month `YYYY-MM`
 * @apiSuccess {Number} months.emails emails created in the month
 * @apiSuccess {Number} templatesAvailable templates available to the company now
 * @apiSuccess {Number} months.customBlocks custom blocks created in the month
 * @apiSuccess {Number} months.activeUsers users with a sign-in in the month
 * @apiSuccess {Date} activeUsersHistoryStartsOn first sign-in event, or null
 * @apiSuccess {Object[]} templateOptions the templates of the company
 */
async function getCompanySummary(req, res) {
  const companyId = companyIdOf(req);
  const months = periodOf(req.query) || DEFAULT_MONTHS;
  const templateId = templateIdOf(req.query);
  const summary = await service.getCompanySummary({
    companyId,
    templateId,
    months,
  });
  res.json(summary);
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

/**
 * @api {get} /activity/company/emails the emails created in a month
 * @apiPermission activity.read
 * @apiName GetActivityCompanyEmails
 * @apiGroup Activity
 *
 * @apiParam {String} [companyId] a super admin names the company; anyone else
 *   reads their own, whatever is sent
 * @apiParam {String} month `YYYY-MM`, in Europe/Paris
 * @apiParam {String} [templateId] narrows to a template of the company
 * @apiParam {String} [cursor] the `nextCursor` of the previous page
 * @apiParam {Number{1-100}} [limit=25] the page size
 * @apiSuccess {Object[]} items newest first
 * @apiSuccess {String} items.id
 * @apiSuccess {String} items.name
 * @apiSuccess {String} items.author
 * @apiSuccess {String} items.template
 * @apiSuccess {Object} items.location workspace, folder and subfolder names
 * @apiSuccess {Date} items.createdAt
 * @apiSuccess {String} nextCursor null on the last page
 */
async function getCompanyEmails(req, res) {
  const companyId = companyIdOf(req);
  const { query } = req;
  const page = await service.listEmails({
    companyId,
    month: monthOf(query),
    templateId: templateIdOf(query),
    cursor: cursorOf(query),
    limit: limitOf(query),
  });
  res.json(page);
}

/**
 * @api {get} /activity/company/custom-blocks the custom blocks of a company
 * @apiPermission activity.read
 * @apiName GetActivityCompanyCustomBlocks
 * @apiGroup Activity
 *
 * @apiParam {String} [companyId] a super admin names the company; anyone else
 *   reads their own, whatever is sent
 * @apiParam {String} [templateId] narrows to a template of the company
 * @apiParam {String} [cursor] the `nextCursor` of the previous page
 * @apiParam {Number{1-100}} [limit=25] the page size
 * @apiSuccess {Object[]} items newest first
 * @apiSuccess {String} items.id
 * @apiSuccess {String} items.name
 * @apiSuccess {String} items.category
 * @apiSuccess {String} items.template
 * @apiSuccess {String} items.author
 * @apiSuccess {Date} items.createdAt
 * @apiSuccess {String} nextCursor null on the last page
 */
async function getCompanyCustomBlocks(req, res) {
  const companyId = companyIdOf(req);
  const { query } = req;
  const page = await service.listCustomBlocks({
    companyId,
    templateId: templateIdOf(query),
    cursor: cursorOf(query),
    limit: limitOf(query),
  });
  res.json(page);
}

/**
 * @api {get} /activity/company/esp-exports the emails exported to an ESP
 * @apiPermission activity.read
 * @apiName GetActivityCompanyEspExports
 * @apiGroup Activity
 *
 * @apiDescription One row per export of an email. The stored reference holds
 *   no date of export: none is sent.
 *
 * @apiParam {String} [companyId] a super admin names the company; anyone else
 *   reads their own, whatever is sent
 * @apiParam {String} [cursor] the `nextCursor` of the previous page
 * @apiParam {Number{1-100}} [limit=25] the page size, in emails
 * @apiSuccess {Object[]} items newest email first
 * @apiSuccess {String} items.id
 * @apiSuccess {String} items.mailingId the id of the email, to open it
 * @apiSuccess {String} items.espType
 * @apiSuccess {String} items.profile
 * @apiSuccess {String} items.campaign
 * @apiSuccess {String} items.email
 * @apiSuccess {String} items.createdMonth `YYYY-MM`, the creation of the email
 * @apiSuccess {String} nextCursor null on the last page
 */
async function getCompanyEspExports(req, res) {
  const companyId = companyIdOf(req);
  const { query } = req;
  const page = await service.listEspExports({
    companyId,
    cursor: cursorOf(query),
    limit: limitOf(query),
  });
  res.json(page);
}

// `withoutUser` is `true` or `false`, a string: anything else is refused.
function withoutUserOf({ withoutUser }) {
  if (withoutUser === undefined || withoutUser === 'false') return false;
  if (withoutUser === 'true') return true;
  throw new createError.BadRequest(ERROR_CODES.INVALID_ACTIVITY_LOG_SCOPE);
}

/**
 * @api {get} /activity/company/logs the API and ESP call log of a company
 * @apiPermission activity.read
 * @apiName GetActivityCompanyLogs
 * @apiGroup Activity
 *
 * @apiDescription A log holds no company: the company's logs are the ones of
 *   its users (up to 2000 of them). Only a status and a shortened body (256
 *   characters, secrets and email addresses hidden) are sent: never the stored
 *   response, nor the stored request.
 *
 *   The logs with no user (written by the bootstrap account) belong to no
 *   company: `withoutUser=true` reads them and needs `activity.read-platform`
 *   (403 otherwise); it ignores `companyId`.
 *
 * @apiParam {String} [companyId] a super admin names the company; anyone else
 *   reads their own, whatever is sent
 * @apiParam {Boolean} [withoutUser=false] the logs with no user instead
 * @apiParam {String} [cursor] the `nextCursor` of the previous page
 * @apiParam {Number{1-100}} [limit=25] the page size
 * @apiSuccess {Object[]} items newest first
 * @apiSuccess {String} items.id
 * @apiSuccess {Number} items.status the HTTP status the provider answered
 * @apiSuccess {String} items.body the start of the response, redacted
 * @apiSuccess {Date} items.createdAt
 * @apiSuccess {String} nextCursor null on the last page
 */
async function getCompanyLogs(req, res) {
  const { query, user } = req;
  const withoutUser = withoutUserOf(query);
  // The logs with no user are the platform's, not any company's.
  if (
    withoutUser &&
    !permissions.can(user, CAPABILITIES.ACTIVITY_READ_PLATFORM)
  ) {
    throw new createError.Forbidden(ERROR_CODES.FORBIDDEN_RESOURCE_OR_ACTION);
  }
  const scope = withoutUser
    ? { withoutUser: true }
    : { companyId: companyIdOf(req) };
  const page = await service.listLogs({
    ...scope,
    cursor: cursorOf(query),
    limit: limitOf(query),
  });
  // Whatever the service hands over, only the view leaves.
  res.json({ items: page.items.map(logView), nextCursor: page.nextCursor });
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

/**
 * @api {get} /activity/platform/summary the figures of every company
 * @apiPermission activity.read-platform
 * @apiName GetActivityPlatformSummary
 * @apiGroup Activity
 *
 * @apiDescription Read from the rollups, never from the live collections: the
 *   figures are as fresh as `computedAt`.
 *
 * @apiParam {String} [companyIds] companies to narrow to, ids separated by commas
 * @apiParam {String} [status=active] statuses to show, separated by commas:
 *   `active`, `demo`, `inactive`; none is `active` alone
 * @apiParam {Number{1-24}} [months=12] the period, the current month last
 * @apiSuccess {String} timezone
 * @apiSuccess {String[]} months the months of the period, oldest first
 * @apiSuccess {Date} computedAt when the rollups read were computed, or null
 * @apiSuccess {Object[]} companyOptions the companies of the status, to filter on
 * @apiSuccess {Object[]} companies one row per company shown
 * @apiSuccess {Object} totals the sums of the rows
 */
async function getPlatformSummary(req, res) {
  const { query } = req;
  const summary = await service.getPlatformSummary({
    companyIds: companyIdsOf(query),
    statuses: statusesOf(query),
    months: periodOf(query) || DEFAULT_MONTHS,
  });
  res.json(summary);
}

/**
 * @api {get} /activity/platform/users the users of a company
 * @apiPermission activity.read-platform
 * @apiName GetActivityPlatformUsers
 * @apiGroup Activity
 *
 * @apiParam {String} companyId the company
 * @apiParam {String} [cursor] the `nextCursor` of the previous page
 * @apiParam {Number{1-100}} [limit=25] the page size
 * @apiSuccess {Object[]} items newest account first: id, name, role,
 *   lastActivity, isDeactivated
 * @apiSuccess {String} nextCursor null on the last page
 */
async function getPlatformUsers(req, res) {
  const { query, user } = req;
  const { companyId } = query;
  if (typeof companyId !== 'string' || !mongoose.isValidObjectId(companyId)) {
    throw new createError.BadRequest(ERROR_CODES.INVALID_OBJECT_ID);
  }
  if (!permissions.canAccessGroup(user, companyId)) {
    throw new createError.Forbidden(ERROR_CODES.FORBIDDEN_RESOURCE_OR_ACTION);
  }
  const page = await service.listCompanyUsers({
    companyId,
    cursor: cursorOf(query),
    limit: limitOf(query),
  });
  res.json({ items: page.items, nextCursor: page.nextCursor });
}

/**
 * @api {post} /activity/platform/rollups/refresh recompute the rollups now
 * @apiPermission activity.read-platform
 * @apiName RefreshActivityRollups
 * @apiGroup Activity
 *
 * Recomputes the last two months, as the nightly script does. It takes no
 * input and is scoped to no company: the rollups are the platform's.
 *
 * @apiSuccess {Date} computedAt when the rollups were computed
 */
async function refreshRollups(req, res) {
  const { computedAt } = await service.refreshRollups();
  res.json({ computedAt });
}
