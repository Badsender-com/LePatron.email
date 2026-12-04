'use strict';

const { McpUsageReports } = require('../common/models.common.js');
const { clock } = require('./mcp-rate-limit.js');

/**
 * The bounds of `report_usage` per connection (ADR 0036): five reports an
 * hour, and a tool and a kind once a day, so that an assistant in a loop
 * neither fills the base nor skews what a reader counts. Read from the
 * reports stored, on the rate limit's clock.
 */

const PER_HOUR = 5;
const HOUR_MS = 60 * 60 * 1000;
const DAY_MS = 24 * HOUR_MS;

// The reports of the caller's connection, or, for a token that carries
// none, of the same user from the same application.
function ofConnection({ userId, clientId, connectionId }) {
  return connectionId
    ? { connectionId }
    : { _user: userId, clientId, connectionId: null };
}

/**
 * Whether the report may be stored.
 *
 * @param {Object} caller `{ userId, clientId, connectionId }`
 * @param {{ tool: string, kind: string }} report
 * @returns {Promise<{ duplicate?: true, waitMinutes?: number }>} nothing
 *   when it may
 */
async function limitOf(caller, { tool, kind }) {
  const now = clock.now();
  const connection = ofConnection(caller);
  const sameToday = await McpUsageReports.countDocuments({
    ...connection,
    tool,
    kind,
    createdAt: { $gt: new Date(now - DAY_MS) },
  });
  if (sameToday) return { duplicate: true };

  const thisHour = await McpUsageReports.find({
    ...connection,
    createdAt: { $gt: new Date(now - HOUR_MS) },
  })
    .select('createdAt')
    .sort({ createdAt: 1 })
    .lean();
  if (thisHour.length < PER_HOUR) return {};
  // The oldest of the hour leaves it first.
  const freed = new Date(thisHour[0].createdAt).getTime() + HOUR_MS;
  return { waitMinutes: Math.max(1, Math.ceil((freed - now) / 60000)) };
}

module.exports = { limitOf, PER_HOUR };
