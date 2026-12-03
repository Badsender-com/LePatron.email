'use strict';

const asyncHandler = require('express-async-handler');

const months = require('./activity.months.js');
const service = require('./activity.service.js');
const platformService = require('./activity.platform.service.js');
const { logView } = require('./activity.logs.js');
const {
  EXPORT_PAGE_SIZE,
  rowsOfPages,
  streamCsv,
} = require('./activity.csv.js');
const {
  companyIdOf,
  templateIdOf,
  monthOf,
  logScopeOf,
  platformFiltersOf,
  usersCompanyIdOf,
} = require('./activity.request.js');

module.exports = {
  exportCompanyEmails: asyncHandler(exportCompanyEmails),
  exportCompanyCustomBlocks: asyncHandler(exportCompanyCustomBlocks),
  exportCompanyEspExports: asyncHandler(exportCompanyEspExports),
  exportCompanyLogs: asyncHandler(exportCompanyLogs),
  exportPlatformSummary: asyncHandler(exportPlatformSummary),
  exportPlatformUsers: asyncHandler(exportPlatformUsers),
};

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
 *   created_at (the creation of the email), exported_at (the date of the
 *   export, empty when none was stored), author, esp_type, profile, email,
 *   template, campaign_id.
 */
async function exportCompanyEspExports(req, res) {
  const companyId = companyIdOf(req);
  await exportPages(res, {
    list: 'esp-exports',
    header: [
      'created_at',
      'exported_at',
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
      item.exportedAt || '',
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
 *   company. Columns: created_at, status, body:
 *   the shortened, redacted body, as in the list, never the stored request or
 *   response.
 */
async function exportCompanyLogs(req, res) {
  const scope = logScopeOf(req);
  // The users of the company are read once for the whole export, not for
  // each page of it.
  const userIds = await service.logUserIdsOf(scope.companyId);
  await exportPages(res, {
    list: 'call-errors',
    header: ['created_at', 'status', 'body'],
    fetchPage: async (cursor) => {
      const page = await service.listLogs({
        ...scope,
        userIds,
        cursor,
        limit: EXPORT_PAGE_SIZE,
      });
      // Only the view of a log leaves, never what the model holds.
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
  const { companies } = await platformService.getPlatformSummary(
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
      platformService.listCompanyUsers({
        companyId,
        cursor,
        limit: EXPORT_PAGE_SIZE,
      }),
    toRow: (item) => [
      item.name,
      item.role,
      textOf(item.lastActivity),
      item.isDeactivated ? 'deactivated' : 'active',
    ],
  });
}
