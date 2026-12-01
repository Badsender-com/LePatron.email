'use strict';

const asyncHandler = require('express-async-handler');
const createError = require('http-errors');
const mongoose = require('mongoose');

const ERROR_CODES = require('../constant/error-codes.js');
const permissions = require('../account/permissions.js');
const { selectedGroupIdOf } = require('../account/request-scope.js');
const { CAPABILITIES } = require('../../shared/access/roles.js');
const months = require('./activity.months.js');
const service = require('./activity.service.js');
const {
  PLATFORM_STATUSES,
  DEFAULT_PLATFORM_STATUSES: DEFAULT_STATUSES,
} = require('./activity.queries.js');
const { logView } = require('./activity.logs.js');
const {
  EXPORT_PAGE_SIZE,
  rowsOfPages,
  streamCsv,
} = require('./activity.csv.js');

module.exports = {
  getCompanySummary: asyncHandler(getCompanySummary),
  getCompanyEmails: asyncHandler(getCompanyEmails),
  getCompanyCustomBlocks: asyncHandler(getCompanyCustomBlocks),
  getCompanyEspExports: asyncHandler(getCompanyEspExports),
  getCompanyLogs: asyncHandler(getCompanyLogs),
  getPlatformSummary: asyncHandler(getPlatformSummary),
  getPlatformUsers: asyncHandler(getPlatformUsers),
  refreshRollups: asyncHandler(refreshRollups),
  exportCompanyEmails: asyncHandler(exportCompanyEmails),
  exportCompanyCustomBlocks: asyncHandler(exportCompanyCustomBlocks),
  exportCompanyEspExports: asyncHandler(exportCompanyEspExports),
  exportCompanyLogs: asyncHandler(exportCompanyLogs),
  exportPlatformSummary: asyncHandler(exportPlatformSummary),
  exportPlatformUsers: asyncHandler(exportPlatformUsers),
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

/**
 * @api {get} /activity/company/summary monthly figures of a company
 * @apiPermission activity.read
 * @apiName GetActivityCompanySummary
 * @apiGroup Activity
 *
 * @apiParam {String} [companyId] a super admin names the company; anyone else
 *   reads their own, whatever is sent
 * @apiParam {String} [templateId] narrows the emails and the custom blocks to a template of the company
 * @apiParam {String} [from] first month of the period, `YYYY-MM` (Paris); with
 *   `to`, at most 240 months, not in the future; none is the current month
 * @apiParam {String} [to] last month of the period, `YYYY-MM`, not before `from`
 * @apiSuccess {String} timezone the timezone of the months (Europe/Paris)
 * @apiSuccess {Object[]} days only when the period is a single month: the
 *   emails created each day of it, `{ day, emails }`, day 1 to the last day (to
 *   today for the current month); null otherwise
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
  const period = periodOf(req.query);
  const templateId = templateIdOf(req.query);
  const summary = await service.getCompanySummary({
    companyId,
    templateId,
    ...period,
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
 *   no date of export: none is sent. `createdAt` is the creation of the email.
 *
 * @apiParam {String} [companyId] a super admin names the company; anyone else
 *   reads their own, whatever is sent
 * @apiParam {String} [cursor] the `nextCursor` of the previous page
 * @apiParam {Number{1-100}} [limit=25] the page size, in emails
 * @apiSuccess {Object[]} items newest email first
 * @apiSuccess {String} items.id
 * @apiSuccess {String} items.mailingId the id of the email, to open it
 * @apiSuccess {Date} items.createdAt the creation of the email (not an export date)
 * @apiSuccess {String} items.author the account that made the email, or the name stored on it
 * @apiSuccess {String} items.espType null when the profile is gone
 * @apiSuccess {String} items.profile the name of the ESP profile
 * @apiSuccess {String} items.email the name of the email
 * @apiSuccess {String} items.template the name of the template
 * @apiSuccess {String} items.campaign the provider's reference of the campaign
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
 * @api {get} /activity/company/logs the API and ESP call errors of a company
 * @apiPermission activity.read
 * @apiName GetActivityCompanyLogs
 * @apiGroup Activity
 *
 * @apiDescription The log only holds the calls to an ESP that failed (the Adobe
 *   connector writes one when a call fails; a successful call leaves none).
 *   A log holds no company: the company's logs are the ones of
 *   its users (up to 2000 of them). Only a status and a shortened body (256
 *   characters, secrets and email addresses hidden) are sent: never the stored
 *   response, nor the stored request.
 *
 *   The logs with no user (an error written without one, notably the older
 *   ones) belong to no company: `withoutUser=true` reads them and needs `activity.read-platform`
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
  const { query } = req;
  const page = await service.listLogs({
    ...logScopeOf(req),
    cursor: cursorOf(query),
    limit: limitOf(query),
  });
  // Whatever the service hands over, only the view leaves.
  res.json({ items: page.items.map(logView), nextCursor: page.nextCursor });
}

// What the logs of a request are the logs of: a company, or (a super admin's)
// the ones with no user.
function logScopeOf(req) {
  const { query, user } = req;
  const withoutUser = withoutUserOf(query);
  // The logs with no user are the platform's, not any company's.
  if (
    withoutUser &&
    !permissions.can(user, CAPABILITIES.ACTIVITY_READ_PLATFORM)
  ) {
    throw new createError.Forbidden(ERROR_CODES.FORBIDDEN_RESOURCE_OR_ACTION);
  }
  return withoutUser ? { withoutUser: true } : { companyId: companyIdOf(req) };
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
 * @apiParam {String} [from] first month of the period, `YYYY-MM` (Paris); with
 *   `to`, at most 240 months, not in the future; none is the current month
 * @apiParam {String} [to] last month of the period, `YYYY-MM`, not before `from`
 * @apiSuccess {String} timezone
 * @apiSuccess {String[]} months the months of the period, oldest first
 * @apiSuccess {Date} computedAt when the rollups read were computed, or null
 * @apiSuccess {Object[]} companyOptions the companies of the status, to filter on
 * @apiSuccess {Object[]} companies one row per company shown
 * @apiSuccess {Object} totals the sums of the rows
 */
async function getPlatformSummary(req, res) {
  const summary = await service.getPlatformSummary(platformFiltersOf(req));
  res.json(summary);
}

function platformFiltersOf({ query }) {
  return {
    companyIds: companyIdsOf(query),
    statuses: statusesOf(query),
    ...periodOf(query),
  };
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
  const { query } = req;
  const page = await service.listCompanyUsers({
    companyId: usersCompanyIdOf(req),
    cursor: cursorOf(query),
    limit: limitOf(query),
  });
  res.json({ items: page.items, nextCursor: page.nextCursor });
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
// One recomputation at a time: a second request while one runs waits for it
// and gets its answer, instead of starting a second platform-wide aggregation.
let refreshInFlight = null;

async function refreshRollups(req, res) {
  if (!refreshInFlight) {
    refreshInFlight = service.refreshRollups().finally(() => {
      refreshInFlight = null;
    });
  }
  const { computedAt } = await refreshInFlight;
  res.json({ computedAt });
}

/*
 * The CSV exports (#1653). Each one answers what the list of the same name
 * answers, for the same capability (the route's), the same scope and the same
 * filters (read by the same functions), the same fields (one column per
 * column of the list, no id and nothing the list does not show), and reads it
 * through the same service function, a page of EXPORT_PAGE_SIZE at a time,
 * written to the response as it comes (see activity.csv.js). Arguments are all
 * checked before the first byte, so a refusal is the JSON error of the list.
 */

// The day in Paris, the time the page counts in; `en-CA` writes YYYY-MM-DD.
const today = () =>
  new Intl.DateTimeFormat('en-CA', {
    timeZone: months.ACTIVITY_TIMEZONE,
  }).format(new Date());
const filenameOf = (list) => `activity-${list}-${today()}.csv`;

// What a list leaves empty is an empty cell, never a dash.
const textOf = (value) => (value === null || value === undefined ? '' : value);

function exportPages(res, { list, header, fetchPage, toRow }) {
  return streamCsv(res, {
    filename: filenameOf(list),
    header,
    rows: rowsOfPages(fetchPage, toRow),
  });
}

/**
 * @api {get} /activity/company/emails.csv the emails created in a month, as CSV
 * @apiPermission activity.read
 * @apiName ExportActivityCompanyEmails
 * @apiGroup Activity
 *
 * @apiDescription The whole list of `/activity/company/emails` for the same
 *   `companyId`, `month` and `templateId`, as a download. Columns: name,
 *   author, template, workspace, folder, subfolder, created_at (UTC, ISO 8601).
 */
async function exportCompanyEmails(req, res) {
  const companyId = companyIdOf(req);
  const { query } = req;
  const month = monthOf(query);
  const templateId = templateIdOf(query);
  await exportPages(res, {
    list: `emails-${month}`,
    header: [
      'name',
      'author',
      'template',
      'workspace',
      'folder',
      'subfolder',
      'created_at',
    ],
    fetchPage: (cursor) =>
      service.listEmails({
        companyId,
        month,
        templateId,
        cursor,
        limit: EXPORT_PAGE_SIZE,
      }),
    toRow: (item) => [
      item.name,
      textOf(item.author),
      textOf(item.template),
      textOf(item.location?.workspace),
      textOf(item.location?.folder),
      textOf(item.location?.subfolder),
      item.createdAt,
    ],
  });
}

/**
 * @api {get} /activity/company/custom-blocks.csv the custom blocks, as CSV
 * @apiPermission activity.read
 * @apiName ExportActivityCompanyCustomBlocks
 * @apiGroup Activity
 *
 * @apiDescription The whole list of `/activity/company/custom-blocks`.
 *   Columns: name, description (the `category` field of the block), template,
 *   author, created_at.
 */
async function exportCompanyCustomBlocks(req, res) {
  const companyId = companyIdOf(req);
  const templateId = templateIdOf(req.query);
  await exportPages(res, {
    list: 'custom-blocks',
    header: ['name', 'description', 'template', 'author', 'created_at'],
    fetchPage: (cursor) =>
      service.listCustomBlocks({
        companyId,
        templateId,
        cursor,
        limit: EXPORT_PAGE_SIZE,
      }),
    toRow: (item) => [
      item.name,
      textOf(item.category),
      textOf(item.template),
      textOf(item.author),
      item.createdAt,
    ],
  });
}

/**
 * @api {get} /activity/company/esp-exports.csv the ESP exports, as CSV
 * @apiPermission activity.read
 * @apiName ExportActivityCompanyEspExports
 * @apiGroup Activity
 *
 * @apiDescription The whole list of `/activity/company/esp-exports`. Columns:
 *   created_at (the creation of the email: no date of export is stored),
 *   author, esp_type, profile, email, template, campaign_id.
 */
async function exportCompanyEspExports(req, res) {
  const companyId = companyIdOf(req);
  await exportPages(res, {
    list: 'esp-exports',
    header: [
      'created_at',
      'author',
      'esp_type',
      'profile',
      'email',
      'template',
      'campaign_id',
    ],
    fetchPage: (cursor) =>
      service.listEspExports({ companyId, cursor, limit: EXPORT_PAGE_SIZE }),
    toRow: (item) => [
      item.createdAt,
      textOf(item.author),
      textOf(item.espType),
      textOf(item.profile),
      item.email,
      textOf(item.template),
      textOf(item.campaign),
    ],
  });
}

/**
 * @api {get} /activity/company/logs.csv the API and ESP call errors, as CSV
 * @apiPermission activity.read
 * @apiName ExportActivityCompanyLogs
 * @apiGroup Activity
 *
 * @apiDescription The whole list of `/activity/company/logs`, with the same
 *   `withoutUser` rule (a super admin's). Columns: created_at, status, body:
 *   the shortened, redacted body, as in the list, never the stored request or
 *   response.
 */
async function exportCompanyLogs(req, res) {
  const scope = logScopeOf(req);
  await exportPages(res, {
    list: 'call-errors',
    header: ['created_at', 'status', 'body'],
    fetchPage: async (cursor) => {
      const page = await service.listLogs({
        ...scope,
        cursor,
        limit: EXPORT_PAGE_SIZE,
      });
      // Whatever the service hands over, only the view leaves.
      return { items: page.items.map(logView), nextCursor: page.nextCursor };
    },
    toRow: (item) => [item.createdAt, textOf(item.status), textOf(item.body)],
  });
}

/**
 * @api {get} /activity/platform/summary.csv the companies table, as CSV
 * @apiPermission activity.read-platform
 * @apiName ExportActivityPlatformSummary
 * @apiGroup Activity
 *
 * @apiDescription One line per company of `/activity/platform/summary` for the
 *   same `companyIds`, `status` and `months`, from the rollups. Columns:
 *   company, status, emails, custom_blocks, active_users, templates. The
 *   summary is one bounded read (one row per company, at most a few hundred),
 *   not a paged list: its rows are written one by one all the same.
 */
async function exportPlatformSummary(req, res) {
  const { companies } = await service.getPlatformSummary(
    platformFiltersOf(req)
  );
  await streamCsv(res, {
    filename: filenameOf('platform-companies'),
    header: [
      'company',
      'status',
      'emails',
      'custom_blocks',
      'active_users',
      'templates',
    ],
    rows: companies.map((company) => [
      company.name,
      company.status,
      company.emails,
      company.customBlocks,
      company.activeUsers,
      company.templates,
    ]),
  });
}

/**
 * @api {get} /activity/platform/users.csv the users of a company, as CSV
 * @apiPermission activity.read-platform
 * @apiName ExportActivityPlatformUsers
 * @apiGroup Activity
 *
 * @apiDescription The whole list of `/activity/platform/users`. Columns: name,
 *   role, last_activity, status (`active` or `deactivated`).
 */
async function exportPlatformUsers(req, res) {
  const companyId = usersCompanyIdOf(req);
  await exportPages(res, {
    list: 'platform-users',
    header: ['name', 'role', 'last_activity', 'status'],
    fetchPage: (cursor) =>
      service.listCompanyUsers({ companyId, cursor, limit: EXPORT_PAGE_SIZE }),
    toRow: (item) => [
      item.name,
      item.role,
      textOf(item.lastActivity),
      item.isDeactivated ? 'deactivated' : 'active',
    ],
  });
}
