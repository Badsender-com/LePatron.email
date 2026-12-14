#!/usr/bin/env node
'use strict';

/**
 * Sets the company of the logs written before a log held one (ADR 0030): the
 * company of the user who made the call, as `createLog` now stores it. The
 * Activity page lists a company's call errors by that field, so a log without
 * it is in no company's list.
 *
 * Idempotent: only the logs with a user and no company are read, and a log is
 * written only while it still has no company. Skipped, and left without a
 * company: a log without a user (it belongs to no company), a log whose user
 * is gone, a log whose user has no company. A run again reads those, and
 * nothing else. The date of a log (`createdAt`, `updatedAt`) is not changed.
 *
 * Usage:
 *   node scripts/activity-logs-company-backfill.js [--batch 1000]
 *
 * Run it once, before the release, after the index `{ _company, createdAt,
 * _id }` is built. It reads the logs in `_id` order, one batch at a time, and
 * the users of each batch with one query. Exits 0 on success, 1 on failure.
 */

const path = require('path');

const SERVER = path.resolve(__dirname, '..', 'packages', 'server');

const DEFAULT_BATCH = 1000;

/**
 * @param {Object} [params]
 * @param {number} [params.batch=1000] the logs read at a time
 * @returns {Promise<{updated: number, userGone: number, userWithoutCompany: number, withoutUser: number}>}
 *   Uses the open mongoose connection.
 */
async function backfillLogCompanies({ batch = DEFAULT_BATCH } = {}) {
  if (!Number.isInteger(batch) || batch < 1) {
    throw new Error(`The batch size must be a positive integer: ${batch}`);
  }
  const { Logs, Users } = require(path.join(
    SERVER,
    'common',
    'models.common.js'
  ));
  // The raw collection: the update keeps `updatedAt` as it is.
  const logs = Logs.collection;
  const counts = { updated: 0, userGone: 0, userWithoutCompany: 0 };
  // `null` matches a missing field as well as an explicit null.
  const pending = { _company: null, _user: { $ne: null } };

  let lastId = null;
  for (;;) {
    const filter = lastId ? { ...pending, _id: { $gt: lastId } } : pending;
    const found = await logs
      .find(filter, { projection: { _user: 1 } })
      // The `_id` order walks the collection once, whatever the plan would
      // pick for `_company: null`.
      .hint({ _id: 1 })
      .sort({ _id: 1 })
      .limit(batch)
      .toArray();
    if (!found.length) break;
    lastId = found[found.length - 1]._id;

    const users = await Users.collection
      .find(
        { _id: { $in: found.map((log) => log._user) } },
        { projection: { _company: 1 } }
      )
      .toArray();
    const companyOf = new Map(
      users.map((user) => [String(user._id), user._company || null])
    );

    const writes = [];
    found.forEach((log) => {
      const key = String(log._user);
      if (!companyOf.has(key)) {
        counts.userGone += 1;
      } else if (!companyOf.get(key)) {
        counts.userWithoutCompany += 1;
      } else {
        writes.push({
          updateOne: {
            filter: { _id: log._id, _company: null },
            update: { $set: { _company: companyOf.get(key) } },
          },
        });
      }
    });
    if (writes.length) {
      const result = await logs.bulkWrite(writes, { ordered: false });
      counts.updated += result.modifiedCount;
    }
  }

  const withoutUser = await logs.countDocuments({ _user: null });
  return { ...counts, withoutUser };
}

function optionOf(argv, name) {
  const index = argv.indexOf(`--${name}`);
  return index === -1 ? undefined : argv[index + 1];
}

/**
 * Connects when nothing is, backfills, disconnects what it connected.
 *
 * @returns {Promise<number>} the exit code
 */
async function main({ argv = process.argv.slice(2) } = {}) {
  const mongoose = require('mongoose');
  const connected = mongoose.connection.readyState !== 0;
  if (!connected) {
    require('dotenv').config();
    const config = require(path.join(SERVER, 'node.config.js'));
    await mongoose.connect(config.database, {
      useNewUrlParser: true,
      useUnifiedTopology: true,
    });
  }
  try {
    const option = optionOf(argv, 'batch');
    const batch = option === undefined ? DEFAULT_BATCH : Number(option);
    const counts = await backfillLogCompanies({ batch });
    // eslint-disable-next-line no-console
    console.log(
      `Logs given their company: ${counts.updated}. Left without one: ${counts.withoutUser} without a user, ${counts.userGone} whose user is gone, ${counts.userWithoutCompany} whose user has no company.`
    );
    return 0;
  } catch (error) {
    // eslint-disable-next-line no-console
    console.error(error.message);
    return 1;
  } finally {
    if (!connected) await mongoose.disconnect();
  }
}

if (require.main === module) {
  main()
    .then((code) => process.exit(code))
    .catch((error) => {
      console.error(error);
      process.exit(1);
    });
}

module.exports = { backfillLogCompanies, main };
