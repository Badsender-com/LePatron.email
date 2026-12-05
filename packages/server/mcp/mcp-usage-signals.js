'use strict';

const { McpCallLogs } = require('../common/models.common.js');
const logger = require('../utils/logger.js');

/**
 * What the call log shows beside the usage reports (ADR 0036), counted at
 * reading time, nothing more stored: the refusals of the period by tool and
 * code, and the calls retried, the same tool called again by the same user
 * from the same application in the same company within two minutes of a
 * refusal or an error. The call log knows no connection.
 */

const RETRY_WINDOW_MS = 2 * 60 * 1000;
// The calls read at most for one period: past that, the counts are of the
// latest ones, and the server says so in its log.
const MAX_CALLS = 50000;

const callerOf = (log) =>
  `${String(log._user)}|${log.clientId || ''}|${String(log._company)}`;
const at = (log) => new Date(log.createdAt).getTime();

function refusalsOf(calls) {
  const counts = new Map();
  calls
    .filter((log) => log.outcome !== 'ok')
    .forEach((log) => {
      // Logged before the calls had a code (ADR 0036): not a refusal left
      // without one, which says UNCODED.
      const code = log.code || 'NOT_LOGGED';
      const key = `${log.name}|${code}`;
      const entry = counts.get(key) || { tool: log.name, code, count: 0 };
      entry.count += 1;
      counts.set(key, entry);
    });
  return [...counts.values()].sort((a, b) => b.count - a.count);
}

// Each refusal followed, within the window, by a call of the same tool from
// the same caller counts once.
function retriesOf(calls) {
  const byCaller = new Map();
  calls.forEach((log) => {
    const key = callerOf(log);
    if (!byCaller.has(key)) byCaller.set(key, []);
    byCaller.get(key).push(log);
  });
  const counts = new Map();
  byCaller.forEach((own) => {
    own.sort((a, b) => at(a) - at(b));
    own.forEach((log, index) => {
      if (log.outcome === 'ok') return;
      const retried = own
        .slice(index + 1)
        .some(
          (next) =>
            next.name === log.name && at(next) - at(log) <= RETRY_WINDOW_MS
        );
      if (retried) counts.set(log.name, (counts.get(log.name) || 0) + 1);
    });
  });
  return [...counts.entries()]
    .map(([tool, count]) => ({ tool, count }))
    .sort((a, b) => b.count - a.count);
}

/**
 * The refusals and the retries of the tools over a period.
 *
 * @param {{ since: number, until: number }} period in milliseconds
 * @returns {Promise<{ refusals: Object[], retries: Object[] }>}
 */
async function usageSignals({ since, until }) {
  const calls = await McpCallLogs.find({
    method: 'tools/call',
    createdAt: { $gte: new Date(since), $lte: new Date(until) },
  })
    .select('_user _company clientId name outcome code createdAt')
    .sort({ createdAt: -1 })
    .limit(MAX_CALLS)
    .lean();
  if (calls.length === MAX_CALLS) {
    logger.warn(
      `[mcp] usage signals: ${MAX_CALLS} calls read, the counts are of the latest`
    );
  }
  return { refusals: refusalsOf(calls), retries: retriesOf(calls) };
}

module.exports = { usageSignals };
