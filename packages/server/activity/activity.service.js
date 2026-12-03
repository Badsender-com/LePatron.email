'use strict';

/**
 * The Activity module's service (ADR 0030): what a company did, read live.
 * It checks nothing about who asks: the route did (capability and scope).
 */

const createError = require('http-errors');
const mongoose = require('mongoose');

const ERROR_CODES = require('../constant/error-codes.js');
const logger = require('../utils/logger.js');
const months = require('./activity.months.js');
const queries = require('./activity.queries.js');
const rollups = require('./activity.rollups.js');
const { activeUsersByMonth } = require('./activity.active-users.js');
const { firstMonthOf } = require('./activity.first-month.js');
const {
  Templates,
  Users,
  Workspaces,
  Folders,
  Profiles,
} = require('../common/models.common.js');

// The rows of a monthly count as { 'YYYY-MM': count }.
function countsByMonth(rows) {
  return Object.fromEntries(
    rows.map(({ _id: { year, month }, count }) => [
      `${year}-${String(month).padStart(2, '0')}`,
      count,
    ])
  );
}

// The rows of a daily count as { day: count }.
async function runDailyCount({ model, pipeline }) {
  const rows = await model.aggregate(pipeline);
  return Object.fromEntries(
    rows.map(({ _id: { day }, count }) => [day, count])
  );
}

function daysOf(month, counts, now) {
  return Array.from({ length: months.daysShown(month, now) }, (_, i) => ({
    day: i + 1,
    emails: counts[i + 1] || 0,
  }));
}

async function runCount({ model, pipeline }) {
  return countsByMonth(await model.aggregate(pipeline));
}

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

/**
 * The figures of one company, one row per month of the period, the months
 * with nothing included.
 *
 * @param {Object} params
 * @param {string} params.companyId a company id, as a string
 * @param {string} [params.templateId] narrows the emails and the custom
 *   blocks to one template of the company (404 if it is not one of its own)
 * @param {string} [params.from] first month, 'YYYY-MM' (Paris)
 * @param {string} [params.to] last month, not before `from`, at most 240 months
 *   in all and not in the future; none is the current month
 * @param {Date} [params.now]
 * @returns {Promise<{timezone: string, firstMonth: ?string, activeUsersHistoryStartsOn: ?Date, templatesAvailable: number, templateOptions: Array<{id: string, name: string}>, months: Array<{month: string, emails: number, customBlocks: number, activeUsers: number}>}>}
 */
async function getCompanySummary({
  companyId,
  templateId,
  from,
  to,
  now = new Date(),
}) {
  // A string only: an object would be read by MongoDB as an operator.
  if (typeof companyId !== 'string' || !mongoose.isValidObjectId(companyId)) {
    throw new createError.BadRequest(ERROR_CODES.INVALID_OBJECT_ID);
  }
  if (
    templateId !== undefined &&
    (typeof templateId !== 'string' || !mongoose.isValidObjectId(templateId))
  ) {
    throw new createError.BadRequest(ERROR_CODES.INVALID_OBJECT_ID);
  }
  const list = periodMonths(from, to, now);
  const start = months.startOfMonth(list[0]);
  const end = months.startOfMonth(months.addMonths(list[list.length - 1]));

  // The template must be one of the company: another company's template, or
  // one that does not exist, is refused the same way, so that nothing is
  // learnt about it.
  await assertOwnTemplate(companyId, templateId);

  const first = queries.firstSignInEvent(companyId);
  const options = queries.templateOptions(companyId);
  const available = queries.templatesAvailable(companyId);
  // A period of a single month also gets its emails by day (the chart).
  const single = list.length === 1;
  const [
    emails,
    templatesCount,
    customBlocks,
    activeUsers,
    firstEvent,
    templateDocs,
    dailyRows,
    firstMonth,
  ] = await Promise.all([
    runCount(queries.emailsSeries(companyId, start, end, templateId)),
    available.model.countDocuments(available.filter),
    runCount(queries.customBlocksSeries(companyId, start, end, templateId)),
    activeUsersByMonth(companyId, start, end),
    first.model
      .findOne(first.filter)
      .sort(first.sort)
      .select('createdAt')
      .lean(),
    options.model.find(options.filter).sort(options.sort).select('name').lean(),
    single
      ? runDailyCount(queries.emailsDaily(companyId, start, end, templateId))
      : null,
    firstMonthOf(companyId),
  ]);

  return {
    timezone: months.ACTIVITY_TIMEZONE,
    // The first month that holds an email, a custom block or a comment,
    // whatever the period and the template: where "since the start" begins.
    firstMonth,
    // The day the sign-in history starts; null when none was recorded yet.
    activeUsersHistoryStartsOn: firstEvent ? firstEvent.createdAt : null,
    // The templates available to the company now, whatever the period.
    templatesAvailable: templatesCount,
    templateOptions: templateDocs.map(({ _id, name }) => ({
      id: String(_id),
      name,
    })),
    // The emails of the month by day, 1 to the last day (today, for the
    // current month); days with none are zero. Only for a single month.
    days: single ? daysOf(list[0], dailyRows, now) : null,
    months: list.map((month) => ({
      month,
      emails: emails[month] || 0,
      customBlocks: customBlocks[month] || 0,
      activeUsers: activeUsers[month] || 0,
    })),
  };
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

const byId = (docs) => new Map(docs.map((doc) => [String(doc._id), doc]));
const present = (ids) => [...new Set(ids.filter(Boolean).map(String))];

// Where each email sits, from the workspace down, as names. One query for the
// folders of the page, one for the parents of the subfolders, one for the
// workspaces: three at most, whatever the page holds. A subfolder is known by
// its parent folder (one from older data may still name a workspace).
async function locationsOf(companyId, mailings) {
  const folderIds = present(mailings.map((m) => m._parentFolder));
  const folders = folderIds.length
    ? await Folders.find(
        { _id: { $in: folderIds } },
        'name _workspace _parentFolder'
      ).lean()
    : [];
  const parentIds = present(
    folders.map((folder) => folder._parentFolder)
  ).filter((id) => !folderIds.includes(id));
  const parents = parentIds.length
    ? await Folders.find(
        { _id: { $in: parentIds } },
        'name _workspace _parentFolder'
      ).lean()
    : [];
  const folderById = byId([...folders, ...parents]);
  const rootOf = (folder) =>
    folder._parentFolder
      ? folderById.get(String(folder._parentFolder))
      : folder;

  const workspaceIds = present([
    ...mailings.map((m) => m._workspace),
    ...[...folderById.values()].map((folder) => folder._workspace),
  ]);
  // The company again: a location is never read across companies.
  const workspaces = workspaceIds.length
    ? await Workspaces.find(
        { _id: { $in: workspaceIds }, _company: companyId },
        'name'
      ).lean()
    : [];
  const workspaceById = byId(workspaces);

  return (mailing) => {
    const location = {};
    const folder =
      mailing._parentFolder && folderById.get(String(mailing._parentFolder));
    const root = folder && rootOf(folder);
    const workspace = workspaceById.get(
      String(root ? root._workspace : mailing._workspace)
    );
    // No workspace of the company, no place: a folder is never named alone.
    if (!workspace) return location;
    location.workspace = workspace.name;
    if (root) location.folder = root.name;
    if (root && folder !== root) location.subfolder = folder.name;
    return location;
  };
}

/**
 * One page of the emails created in a month (Paris), newest first, by keyset.
 * Authors and templates are resolved with one query each for the whole page.
 *
 * @param {Object} params
 * @param {string} params.companyId a company id, as a string
 * @param {string} params.month `YYYY-MM`
 * @param {string} [params.templateId] narrows to one template of the company
 *   (404 if it is not one of its own)
 * @param {string} [params.cursor] the `nextCursor` of the previous page
 * @param {number} [params.limit=25] 1 to 100
 * @returns {Promise<{items: Array<{id: string, name: string, author: ?string, template: ?string, location: Object, createdAt: Date}>, nextCursor: ?string}>}
 */
async function listEmails({
  companyId,
  month,
  templateId,
  cursor,
  limit = DEFAULT_PAGE_SIZE,
}) {
  assertObjectId(companyId);
  if (templateId !== undefined) assertObjectId(templateId);
  if (typeof month !== 'string' || !/^\d{4}-(0[1-9]|1[0-2])$/.test(month)) {
    throw new createError.BadRequest(ERROR_CODES.INVALID_ACTIVITY_MONTH);
  }
  if (!Number.isInteger(limit) || limit < 1 || limit > MAX_PAGE_SIZE) {
    throw new createError.BadRequest(ERROR_CODES.INVALID_PAGE_SIZE);
  }
  const after = cursor === undefined ? null : decodeCursor(cursor);
  await assertOwnTemplate(companyId, templateId);

  const query = queries.emailsPage(
    companyId,
    month,
    after,
    limit + 1,
    templateId
  );
  // One more than asked: its presence says there is a next page.
  const found = await query.model
    .find(query.filter)
    .sort(query.sort)
    .limit(query.limit)
    .select(query.select)
    .lean();
  const rows = found.slice(0, limit);

  const userIds = present(rows.map((row) => row._user));
  const templateIds = present(rows.map((row) => row._wireframe));
  const [users, templates, locate] = await Promise.all([
    userIds.length ? Users.find({ _id: { $in: userIds } }, 'name').lean() : [],
    templateIds.length
      ? Templates.find(
          { _id: { $in: templateIds }, _company: companyId },
          'name'
        ).lean()
      : [],
    locationsOf(companyId, rows),
  ]);
  const userById = byId(users);
  const templateById = byId(templates);

  return {
    items: rows.map((row) => ({
      id: String(row._id),
      name: row.name,
      // The author as the account says now; the name stored on the email
      // when the account is gone.
      author: userById.get(String(row._user))?.name || row.author || null,
      template: templateById.get(String(row._wireframe))?.name || null,
      location: locate(row),
      createdAt: row.createdAt,
    })),
    nextCursor:
      found.length > limit ? encodeCursor(rows[rows.length - 1]) : null,
  };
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

/**
 * One page of the custom blocks of a company, newest first, by keyset. The
 * content of a block is never read.
 *
 * @param {Object} params
 * @param {string} params.companyId a company id, as a string
 * @param {string} [params.templateId] narrows to one template of the company
 *   (404 if it is not one of its own)
 * @param {string} [params.cursor] the `nextCursor` of the previous page
 * @param {number} [params.limit=25] 1 to 100
 * @returns {Promise<{items: Array<{id: string, name: string, category: ?string, template: ?string, author: ?string, createdAt: Date}>, nextCursor: ?string}>}
 */
async function listCustomBlocks({
  companyId,
  templateId,
  cursor,
  limit = DEFAULT_PAGE_SIZE,
}) {
  const after = await checkedPageArguments({
    companyId,
    templateId,
    cursor,
    limit,
  });
  const found = await readPage(
    queries.customBlocksPage(companyId, templateId, after, limit + 1)
  );
  const rows = found.slice(0, limit);

  const userIds = present(rows.map((row) => row._user));
  const templateIds = present(rows.map((row) => row._template));
  const [users, templates] = await Promise.all([
    userIds.length ? Users.find({ _id: { $in: userIds } }, 'name').lean() : [],
    templateIds.length
      ? Templates.find(
          { _id: { $in: templateIds }, _company: companyId },
          'name'
        ).lean()
      : [],
  ]);
  const userById = byId(users);
  const templateById = byId(templates);

  return {
    items: rows.map((row) => ({
      id: String(row._id),
      name: row.name,
      category: row.category || null,
      template: templateById.get(String(row._template))?.name || null,
      author: userById.get(String(row._user))?.name || null,
      createdAt: row.createdAt,
    })),
    nextCursor:
      found.length > limit ? encodeCursor(rows[rows.length - 1]) : null,
  };
}

// The id a stored reference holds, as a string, or none: the value is an id
// as a 24-character hex string or as an ObjectId, nothing else.
function storedIdOf(value) {
  if (typeof value === 'string') return OBJECT_ID.test(value) ? value : null;
  if (value instanceof mongoose.Types.ObjectId) return String(value);
  return null;
}

const MAX_CAMPAIGN_LENGTH = 100;

// A campaign is the provider's reference, a string or a number: any other
// stored value is not shown.
function campaignOf(value) {
  const shown =
    typeof value === 'string' || Number.isFinite(value) ? String(value) : null;
  return shown ? shown.slice(0, MAX_CAMPAIGN_LENGTH) : null;
}

/**
 * One page of the emails of a company exported to an ESP, newest first by
 * creation, by keyset. A page holds `limit` emails and one row per export of
 * each (an email sent to two profiles is two rows). `createdAt` is the
 * creation of the email; `exportedAt` the date of the export, stored by
 * `updateMailEspIds` since it was added, null for an older export (ADR 0030).
 *
 * @param {Object} params
 * @param {string} params.companyId a company id, as a string
 * @param {string} [params.cursor] the `nextCursor` of the previous page
 * @param {number} [params.limit=25] 1 to 100 emails
 * @returns {Promise<{items: Array<{id: string, mailingId: string, createdAt: Date, exportedAt: ?Date, author: ?string, espType: ?string, profile: ?string, email: string, template: ?string, campaign: ?string}>, nextCursor: ?string}>}
 */
async function listEspExports({
  companyId,
  cursor,
  limit = DEFAULT_PAGE_SIZE,
}) {
  const after = await checkedPageArguments({ companyId, cursor, limit });
  const found = await readPage(
    queries.espExportsPage(companyId, after, limit + 1)
  );
  const rows = found.slice(0, limit);

  // `espIds` is an untyped array: only a real id is looked up, any other
  // value stays an unknown profile instead of failing the page.
  const profileIds = present(
    rows.flatMap((row) =>
      (row.espIds || []).map((esp) => storedIdOf(esp?.profileId))
    )
  );
  const userIds = present(rows.map((row) => row._user));
  const templateIds = present(rows.map((row) => row._wireframe));
  // One query each for the whole page. The company again: a profile or a
  // template is never read across companies. Names (and the type of a
  // profile) only: nothing of a profile's credentials is read.
  const [profiles, users, templates] = await Promise.all([
    profileIds.length
      ? Profiles.find(
          { _id: { $in: profileIds }, _company: companyId },
          'name type'
        ).lean()
      : [],
    userIds.length ? Users.find({ _id: { $in: userIds } }, 'name').lean() : [],
    templateIds.length
      ? Templates.find(
          { _id: { $in: templateIds }, _company: companyId },
          'name'
        ).lean()
      : [],
  ]);
  const profileById = byId(profiles);
  const userById = byId(users);
  const templateById = byId(templates);

  return {
    items: rows.flatMap((row) =>
      (row.espIds || []).map((esp, index) => {
        const profile = profileById.get(String(storedIdOf(esp?.profileId)));
        return {
          id: `${row._id}:${index}`,
          // The email itself, to open it: the id of the row is the export's.
          mailingId: String(row._id),
          // When the email was created.
          createdAt: row.createdAt,
          // When it was exported: stored with the exports made since it was
          // added, none (null) for the older ones, and never made up.
          exportedAt: exportDateOf(esp),
          // The account as it is now; the name stored on the email when the
          // account is gone.
          author: userById.get(String(row._user))?.name || row.author || null,
          espType: profile?.type || null,
          profile: profile?.name || null,
          email: row.name,
          // Likewise, the name stored on the email when the template is gone.
          template:
            templateById.get(String(row._wireframe))?.name ||
            row.wireframe ||
            null,
          campaign: campaignOf(esp?.campaignId),
        };
      })
    ),
    nextCursor:
      found.length > limit ? encodeCursor(rows[rows.length - 1]) : null,
  };
}

// Newest first, `_id` breaking the ties: the order of the query, for rows
// that come from several.
function newestFirst(rows) {
  return [...rows].sort(
    (a, b) =>
      b.createdAt - a.createdAt ||
      (String(a._id) < String(b._id)
        ? 1
        : String(a._id) > String(b._id)
        ? -1
        : 0)
  );
}

// The date an export was stored with: `espIds` is an untyped array, so only a
// real date is handed over.
function exportDateOf(esp) {
  const value = esp?.exportedAt;
  return value instanceof Date && !Number.isNaN(+value) ? value : null;
}

/**
 * The ids of the users of a company whose logs are the company's, read once
 * for a whole export rather than for each of its pages. A company with more
 * than `MAX_COMPANY_USERS` users has the logs of the others left out: a warning
 * says so.
 *
 * @param {string} companyId the company, as a string
 * @returns {Promise<string[]>}
 */
async function logUserIdsOf(companyId) {
  assertObjectId(companyId);
  const users = queries.companyUsers(companyId);
  const userDocs = await users.model
    .find(users.filter)
    .select(users.select)
    .limit(users.limit)
    .lean();
  if (userDocs.length >= queries.MAX_COMPANY_USERS) {
    logger.warn(
      `Activity call log: company ${companyId} has at least ${queries.MAX_COMPANY_USERS} users, the logs of the others are not listed`
    );
  }
  return userDocs.map((user) => String(user._id));
}

/**
 * One page of the call log, newest first, by keyset. A company's logs are the
 * ones of its users (a log holds no company): the ids of its users are read
 * first, unless the caller already holds them, then the page by `$in` on them.
 * An error written without a user belongs to no company and is not part of
 * any page.
 *
 * What comes back is the stored status, response and date of each log, never
 * the stored request: the route builds what is sent from them (logView, in
 * activity.logs.js), a redacted and shortened body.
 *
 * @param {Object} params
 * @param {string} params.companyId the company, as a string
 * @param {string[]} [params.userIds] what `logUserIdsOf(companyId)` answered,
 *   for a caller reading many pages
 * @param {string} [params.cursor] the `nextCursor` of the previous page
 * @param {number} [params.limit=25] 1 to 100
 * @returns {Promise<{items: Array<{_id: *, responseStatus: ?number, response: *, createdAt: Date}>, nextCursor: ?string}>}
 */
async function listLogs({
  companyId,
  userIds,
  cursor,
  limit = DEFAULT_PAGE_SIZE,
}) {
  const after = await checkedPageArguments({ companyId, cursor, limit });
  const ids = userIds || (await logUserIdsOf(companyId));
  // No user, no log: nothing to read.
  if (!ids.length) return { items: [], nextCursor: null };
  // A `$in` on many users is read in chunks (see the queries), each chunk
  // gives its own newest rows and the best of all of them is the page.
  const chunks = [];
  for (let i = 0; i < ids.length; i += queries.USERS_PER_LOG_QUERY) {
    chunks.push(ids.slice(i, i + queries.USERS_PER_LOG_QUERY));
  }
  const pages = await Promise.all(
    chunks.map((chunk) => readPage(queries.logsPage(chunk, after, limit + 1)))
  );
  const found = newestFirst(pages.flat()).slice(0, limit + 1);
  const rows = found.slice(0, limit);

  return {
    items: rows,
    nextCursor:
      found.length > limit ? encodeCursor(rows[rows.length - 1]) : null,
  };
}

const MAX_PLATFORM_COMPANIES = 200;

/**
 * The Platform view: one row per company, read from the rollups, never from
 * the live collections. `emails` and `customBlocks` are totals over the
 * period; `activeUsers` and `templates` are the last figure the period holds
 * (the same active user in three months is one user, and the templates are a
 * count of now).
 *
 * @param {Object} params
 * @param {string[]} [params.companyIds] narrows to some companies
 * @param {string[]} [params.statuses] the statuses of the companies shown,
 *   among the ones a company can have; none (or an empty list) is `active`
 *   alone
 * @param {string} [params.from] first month, 'YYYY-MM' (Paris)
 * @param {string} [params.to] last month, not before `from`, at most 240 months
 *   in all and not in the future; none is the current month
 * @param {Date} [params.now]
 * @returns {Promise<{timezone: string, firstMonth: ?string, months: string[], computedAt: ?Date, historyFrom: ?string, historyComplete: boolean, companyOptions: Array<{id: string, name: string, status: string}>, companies: Array<Object>, totals: Object}>}
 */
async function getPlatformSummary({
  companyIds,
  statuses,
  from,
  to,
  now = new Date(),
}) {
  if (
    statuses !== undefined &&
    (!Array.isArray(statuses) ||
      !statuses.every((status) => queries.PLATFORM_STATUSES.includes(status)))
  ) {
    throw new createError.BadRequest(ERROR_CODES.INVALID_ACTIVITY_STATUS);
  }
  // An empty selection is the default, never every company.
  const shownStatuses =
    statuses && statuses.length ? statuses : queries.DEFAULT_PLATFORM_STATUSES;
  if (companyIds !== undefined) {
    if (
      !Array.isArray(companyIds) ||
      companyIds.length > MAX_PLATFORM_COMPANIES
    ) {
      throw new createError.BadRequest(ERROR_CODES.INVALID_OBJECT_ID);
    }
    companyIds.forEach(assertObjectId);
  }
  const list = periodMonths(from, to, now);

  const companiesQuery = queries.platformCompanies(shownStatuses);
  const found = await companiesQuery.model
    .find(companiesQuery.filter)
    .sort(companiesQuery.sort)
    .select(companiesQuery.select)
    .lean();
  const options = found.map(({ _id, name, status: state }) => ({
    id: String(_id),
    name,
    status: state,
  }));
  const wanted = companyIds ? new Set(companyIds) : null;
  const shown = wanted ? options.filter(({ id }) => wanted.has(id)) : options;

  const shownIds = shown.map(({ id }) => id);
  const rollupQuery = queries.platformRollups({
    from: list[0],
    to: list[list.length - 1],
    companyIds: shownIds,
  });
  const templatesQuery = queries.platformTemplates({ companyIds: shownIds });
  const [periodRows, templateRows] = shown.length
    ? await Promise.all(
        [rollupQuery, templatesQuery].map(({ model, filter, select }) =>
          model.find(filter).select(select).lean()
        )
      )
    : [[], []];
  const rows = [...periodRows, ...templateRows];
  const oldest = queries.oldestRollup();
  const oldestRow = await oldest.model
    .findOne(oldest.filter)
    .sort(oldest.sort)
    .select({ month: 1, _id: 0 })
    .lean();

  const byCompany = new Map(
    shown.map((company) => [
      company.id,
      {
        ...company,
        emails: 0,
        customBlocks: 0,
        activeUsers: 0,
        templates: 0,
      },
    ])
  );
  // The month of the figure kept for the metrics that are not summed.
  const keptMonth = new Map();
  let computedAt = null;
  // The oldest month with an emails rollup among those read. A run writes a
  // figure (a zero too) for every month it covers and every company, so a
  // month with none was never computed: it is not a month without emails.
  let historyFrom = null;
  rows.forEach((row) => {
    const company = byCompany.get(String(row._company));
    if (!company) return;
    if (!computedAt || row.computedAt > computedAt) computedAt = row.computedAt;
    if (row.metric === 'emails' && (!historyFrom || row.month < historyFrom)) {
      historyFrom = row.month;
    }
    if (row.metric === 'emails' || row.metric === 'customBlocks') {
      company[row.metric] += row.value;
    } else {
      const key = `${row._company}:${row.metric}`;
      if (!keptMonth.has(key) || row.month >= keptMonth.get(key)) {
        keptMonth.set(key, row.month);
        company[row.metric] = row.value;
      }
    }
  });
  const companies = [...byCompany.values()];
  const totalOf = (key) => companies.reduce((sum, row) => sum + row[key], 0);

  return {
    timezone: months.ACTIVITY_TIMEZONE,
    months: list,
    computedAt,
    // Whether the rollups reach back to the first month asked: false when
    // the older months were never computed (the backfill has not run).
    historyFrom,
    historyComplete: historyFrom !== null && historyFrom <= list[0],
    // The oldest month with a rollup, whatever the period: where "since the
    // start" begins here, and the first month the page can show.
    firstMonth: oldestRow ? oldestRow.month : null,
    companyOptions: options,
    companies,
    totals: {
      emails: totalOf('emails'),
      customBlocks: totalOf('customBlocks'),
      activeUsers: totalOf('activeUsers'),
      templates: totalOf('templates'),
    },
  };
}

/**
 * One page of the users of a company, newest account first, by keyset. A super
 * admin's list: the role, the last activity and whether the account is
 * deactivated, no more.
 *
 * @param {Object} params
 * @param {string} params.companyId a company id, as a string
 * @param {string} [params.cursor] the `nextCursor` of the previous page
 * @param {number} [params.limit=25] 1 to 100
 * @returns {Promise<{items: Array<{id: string, name: string, role: string, lastActivity: ?Date, isDeactivated: boolean}>, nextCursor: ?string}>}
 */
async function listCompanyUsers({
  companyId,
  cursor,
  limit = DEFAULT_PAGE_SIZE,
}) {
  const after = await checkedPageArguments({ companyId, cursor, limit });
  const found = await readPage(
    queries.companyUsersPage(companyId, after, limit + 1)
  );
  const rows = found.slice(0, limit);
  return {
    items: rows.map((row) => ({
      id: String(row._id),
      name: row.name || row.email || '',
      role: row.role || 'regular_user',
      lastActivity: row.lastActivity || null,
      isDeactivated: !!row.isDeactivated,
    })),
    nextCursor:
      found.length > limit
        ? encodeCursor({
            createdAt: rows[rows.length - 1]._id.getTimestamp(),
            _id: rows[rows.length - 1]._id,
          })
        : null,
  };
}

/**
 * Recomputes the rollups of the last two months now, as the nightly script
 * does (a super admin's forced refresh).
 *
 * @returns {Promise<{computedAt: Date}>} when the rollups were computed
 */
async function refreshRollups() {
  return rollups.recomputeRecentRollups();
}

module.exports = {
  refreshRollups,
  getPlatformSummary,
  listCompanyUsers,
  getCompanySummary,
  listLogs,
  logUserIdsOf,
  listEmails,
  listCustomBlocks,
  listEspExports,
};
