'use strict';

const asyncHandler = require('express-async-handler');

const service = require('./activity.service.js');
const platformService = require('./activity.platform.service.js');
const { logView } = require('./activity.logs.js');
const {
  companyIdOf,
  periodOf,
  templateIdOf,
  monthOf,
  cursorOf,
  limitOf,
  logScopeOf,
  platformFiltersOf,
  usersCompanyIdOf,
} = require('./activity.request.js');

// The lists of the Activity page; their CSV exports are in
// activity.export.controller.js.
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
 * @apiDescription One row per export of an email. `createdAt` is the creation
 *   of the email; `exportedAt` is the date of the export, stored with the
 *   exports made since it was added (null for the older ones).
 *
 * @apiParam {String} [companyId] a super admin names the company; anyone else
 *   reads their own, whatever is sent
 * @apiParam {String} [cursor] the `nextCursor` of the previous page
 * @apiParam {Number{1-100}} [limit=25] the page size, in emails
 * @apiSuccess {Object[]} items newest email first
 * @apiSuccess {String} items.id
 * @apiSuccess {String} items.mailingId the id of the email, to open it
 * @apiSuccess {Date} items.createdAt the creation of the email
 * @apiSuccess {Date} items.exportedAt the date of the export, null when none was stored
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
 *   response, nor the stored request. A log with no user (an error written
 *   without one, notably the older ones) belongs to no company and is never
 *   listed.
 *
 * @apiParam {String} [companyId] a super admin names the company; anyone else
 *   reads their own, whatever is sent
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
  // Only the view of a log leaves, never what the model holds.
  res.json({ items: page.items.map(logView), nextCursor: page.nextCursor });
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
  const summary = await platformService.getPlatformSummary(
    platformFiltersOf(req)
  );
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
  const { query } = req;
  const page = await platformService.listCompanyUsers({
    companyId: usersCompanyIdOf(req),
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
// One recomputation at a time: a second request while one runs waits for it
// and gets its answer, instead of starting a second platform-wide aggregation.
// The lock lives in this worker process only: two requests on two workers of
// the cluster still run two recomputations, each correct (every write is an
// upsert on company, metric and month), at twice the cost.
let refreshInFlight = null;

async function refreshRollups(req, res) {
  if (!refreshInFlight) {
    refreshInFlight = platformService.refreshRollups().finally(() => {
      refreshInFlight = null;
    });
  }
  const { computedAt } = await refreshInFlight;
  res.json({ computedAt });
}
