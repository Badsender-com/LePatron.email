'use strict';

const {
  McpUsageReports,
  McpUsageReportCounts,
} = require('../common/models.common.js');
const { clock } = require('./mcp-rate-limit.js');

/**
 * The bounds of `report_usage` (ADR 0036): a tool and a kind once a day per
 * connection, five reports an hour per connection, twenty a day per user and
 * fifty a day per company, so that an assistant in a loop neither fills the
 * base nor skews what a reader counts. Each holds for reports sent at once:
 * the same day's duplicate is refused by a unique index, and each report is
 * counted by an atomic increment, then removed when one bound is over. On
 * the rate limit's clock, in UTC hours and days.
 */

const PER_HOUR = 5;
const PER_USER_PER_DAY = 20;
const PER_COMPANY_PER_DAY = 50;
const HOUR_MS = 60 * 60 * 1000;
const DAY_MS = 24 * HOUR_MS;
// MongoDB's code for a write a unique index refuses.
const DUPLICATE_KEY = 11000;

const dayOf = (now) => new Date(now).toISOString().slice(0, 10);
const startOf = (now, period) => Math.floor(now / period) * period;

// What is counted for a report, over which period, and up to how many.
function boundsOf(caller, now) {
  const hour = startOf(now, HOUR_MS);
  const day = startOf(now, DAY_MS);
  const connection = caller.connectionId
    ? `connection:${caller.connectionId}`
    : `application:${caller.userId}:${caller.clientId}`;
  return [
    { scope: 'connection', key: `${connection}:${hour}`, max: PER_HOUR },
    {
      scope: 'user',
      key: `user:${caller.userId}:${day}`,
      max: PER_USER_PER_DAY,
    },
    {
      scope: 'company',
      key: `company:${caller.companyId}:${day}`,
      max: PER_COMPANY_PER_DAY,
    },
  ].map((bound) => ({
    ...bound,
    endsAt: bound.scope === 'connection' ? hour + HOUR_MS : day + DAY_MS,
  }));
}

// One more report in a bound's period: the count once it is added. Two first
// reports at once may both insert the counter: the one refused counts again.
async function counted({ key, endsAt }) {
  const add = () =>
    McpUsageReportCounts.findOneAndUpdate(
      { key },
      { $inc: { count: 1 }, $setOnInsert: { expiresAt: new Date(endsAt) } },
      { upsert: true, new: true }
    ).lean();
  try {
    return (await add()).count;
  } catch (err) {
    if (err?.code !== DUPLICATE_KEY) throw err;
    return (await add()).count;
  }
}

/**
 * Whether a report of a caller without a connection was already sent that
 * day: a report of a connection is refused by its unique index.
 *
 * @param {Object} caller `{ userId, clientId, connectionId }`
 * @param {{ tool: string, kind: string, day: string }} report
 * @returns {Promise<boolean>}
 */
async function reportedToday(caller, { tool, kind, day }) {
  if (caller.connectionId) return false;
  return McpUsageReports.exists({
    _user: caller.userId,
    clientId: caller.clientId,
    connectionId: null,
    tool,
    kind,
    day,
  });
}

/**
 * Stores a report within its bounds.
 *
 * @param {Object} caller `{ userId, clientId, connectionId, companyId }`
 * @param {Object} record the report, with its `day`
 * @returns {Promise<{ report?: Object, duplicate?: true,
 *   over?: { scope: string, waitMinutes: number } }>}
 */
async function storedWithin(caller, record) {
  if (await reportedToday(caller, record)) return { duplicate: true };
  let report;
  try {
    report = await McpUsageReports.create(record);
  } catch (err) {
    if (err?.code === DUPLICATE_KEY) return { duplicate: true };
    throw err;
  }
  const now = clock.now();
  const bounds = boundsOf(caller, now);
  const counts = await Promise.all(bounds.map(counted));
  const over = bounds.find((bound, index) => counts[index] > bound.max);
  if (!over) return { report };
  await McpUsageReports.deleteOne({ _id: report._id });
  const waitMinutes = Math.max(1, Math.ceil((over.endsAt - now) / 60000));
  return { over: { scope: over.scope, waitMinutes } };
}

module.exports = {
  storedWithin,
  dayOf,
  PER_HOUR,
  PER_USER_PER_DAY,
  PER_COMPANY_PER_DAY,
};
