'use strict';

const { McpCallLogs } = require('../common/models.common.js');
const { REFUSAL_CODES, KNOWN_CODES } = require('./mcp-refusal-codes.js');
const { knownToolName } = require('./mcp-tool-registry.js');

/**
 * What the call log shows beside the usage reports (ADR 0036), counted at
 * reading time, nothing more stored: the refusals of the period by tool and
 * code, the failures of the server by tool, and the calls retried, the same
 * tool called again by the same user from the same application in the same
 * company within two minutes of a refusal or an error. The call log knows no
 * connection. Only the tools the server registers are named: any other name
 * counts as one unknown tool, never as it was typed.
 */

const RETRY_WINDOW_MS = 2 * 60 * 1000;
// The calls read at most for one period: past that, the counts are of the
// latest ones, and the answer says since when.
const MAX_CALLS = 50000;
// The rows of each count, the most frequent first.
const MAX_REFUSAL_ROWS = 100;
const MAX_RETRY_ROWS = 50;
const MAX_SERVER_ERROR_ROWS = 50;
// The code of a call logged before the calls had one: not a refusal left
// without a code of its own, which says UNCODED.
const NOT_LOGGED = 'NOT_LOGGED';

const callerOf = (log) =>
  `${String(log._user)}|${log.clientId || ''}|${String(log._company)}`;
const at = (log) => new Date(log.createdAt).getTime();

function codeOf(log) {
  if (!log.code) return NOT_LOGGED;
  return KNOWN_CODES.includes(log.code) ? log.code : REFUSAL_CODES.UNCODED;
}

// Counts by key, as rows, the most frequent first, `max` of them.
function rowsOf(counts, max) {
  return [...counts.values()].sort((a, b) => b.count - a.count).slice(0, max);
}

function bump(counts, key, row) {
  const entry = counts.get(key) || { ...row, count: 0 };
  entry.count += 1;
  counts.set(key, entry);
}

function failuresOf(calls) {
  const refusals = new Map();
  const serverErrors = new Map();
  calls.forEach((log) => {
    if (log.outcome === 'ok') return;
    const code = codeOf(log);
    if (code === REFUSAL_CODES.SERVER_ERROR) {
      bump(serverErrors, log.tool, { tool: log.tool });
      return;
    }
    bump(refusals, `${log.tool}|${code}`, { tool: log.tool, code });
  });
  return {
    refusals: rowsOf(refusals, MAX_REFUSAL_ROWS),
    serverErrors: rowsOf(serverErrors, MAX_SERVER_ERROR_ROWS),
  };
}

// Each refusal or error followed, within the window, by a call of the same
// tool from the same caller counts once. One pass over the calls, the oldest
// first: a caller's next call of the tool ends the wait of its last failure.
function retriesOf(calls) {
  const lastFailure = new Map();
  const counts = new Map();
  calls.forEach((log) => {
    const key = `${callerOf(log)}|${log.tool}`;
    const failedAt = lastFailure.get(key);
    if (failedAt !== undefined) {
      lastFailure.delete(key);
      if (at(log) - failedAt <= RETRY_WINDOW_MS) {
        bump(counts, log.tool, { tool: log.tool });
      }
    }
    if (log.outcome !== 'ok') lastFailure.set(key, at(log));
  });
  return rowsOf(counts, MAX_RETRY_ROWS);
}

/**
 * The refusals, the failures of the server and the retries of the tools
 * over a period.
 *
 * @param {{ since: number, until: number }} period in milliseconds
 * @param {string[]} toolNames the tools the server registers
 * @param {{ maxCalls?: number }} [options]
 * @returns {Promise<{ refusals: Object[], serverErrors: Object[],
 *   retries: Object[], signalsTruncated?: true, countedSince?: string }>}
 *   `signalsTruncated` when the period held more calls than are read, which
 *   are counted from `countedSince` on
 */
async function usageSignals(
  { since, until },
  toolNames,
  { maxCalls = MAX_CALLS } = {}
) {
  const known = new Set(toolNames);
  const latest = await McpCallLogs.find({
    method: 'tools/call',
    createdAt: { $gte: new Date(since), $lte: new Date(until) },
  })
    .select('_user _company clientId name outcome code createdAt')
    .sort({ createdAt: -1 })
    .limit(maxCalls)
    .lean();
  const calls = latest
    .reverse()
    .map((log) => ({ ...log, tool: knownToolName(log.name, known) }));
  const truncated = calls.length >= maxCalls && calls.length > 0;
  return {
    ...failuresOf(calls),
    retries: retriesOf(calls),
    ...(truncated && {
      signalsTruncated: true,
      countedSince: new Date(calls[0].createdAt).toISOString(),
    }),
  };
}

module.exports = {
  usageSignals,
  failuresOf,
  retriesOf,
  NOT_LOGGED,
  MAX_CALLS_READ: MAX_CALLS,
};
