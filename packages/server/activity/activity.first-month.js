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
    queries.firstActivity(companyId).map(({ model, filter }) =>
      model
        .findOne(filter)
        .sort({ createdAt: 1 })
        // No `_id: 0`: Mongoose 5 then reads the projection as an exclusion
        // and adds the schema's unselected fields (an email's
        // `libraryEntries: 0`), a mix MongoDB refuses.
        .select({ createdAt: 1 })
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
