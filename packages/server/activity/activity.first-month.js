'use strict';

/**
 * The first month of data of a company (ADR 0030): where "since the start"
 * begins. One function the service and the backfill both call.
 */

const months = require('./activity.months.js');
const queries = require('./activity.queries.js');

// The first month of the company that holds an email, a custom block or a
// comment, a Paris month, or null when it holds none yet.
async function firstMonthOf(companyId) {
  const dates = await Promise.all(
    queries
      .firstActivity(companyId)
      .map(({ model, filter }) =>
        model
          .findOne(filter)
          .sort({ createdAt: 1 })
          .select({ createdAt: 1, _id: 0 })
          .lean()
      )
  );
  const oldest = dates
    .filter(Boolean)
    .map(({ createdAt }) => createdAt)
    .sort((a, b) => a - b)[0];
  return oldest ? months.monthOf(oldest) : null;
}

module.exports = { firstMonthOf };
