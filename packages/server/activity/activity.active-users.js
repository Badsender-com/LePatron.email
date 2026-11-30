'use strict';

/**
 * The active users of each Paris month of a range (ADR 0030): the union of the
 * users of the four sources (sign-ins, emails, custom blocks and comments, see
 * `activeUsersSources` in activity.queries.js), one count per month. A user who
 * meets several conditions in a month counts once. The one function the live
 * view and the rollups both call, so that they cannot diverge.
 */

const queries = require('./activity.queries.js');

/**
 * @param {string} companyId a company id
 * @param {Date} from first instant of the range (inclusive)
 * @param {Date} to first instant after the range
 * @returns {Promise<Object<string, number>>} { 'YYYY-MM': distinct users }
 */
async function activeUsersByMonth(companyId, from, to) {
  const sources = queries.activeUsersSources(companyId, from, to);
  const rows = await Promise.all(
    sources.map(({ model, pipeline }) => model.aggregate(pipeline))
  );
  // A company has tens or hundreds of users and the range at most 240 months:
  // the sets stay small.
  const usersOf = new Map();
  rows.flat().forEach(({ _id: { year, month, user } }) => {
    const key = year + '-' + String(month).padStart(2, '0');
    if (!usersOf.has(key)) usersOf.set(key, new Set());
    usersOf.get(key).add(String(user));
  });
  return Object.fromEntries(
    [...usersOf].map(([month, users]) => [month, users.size])
  );
}

module.exports = { activeUsersByMonth };
