#!/usr/bin/env node
'use strict';

/**
 * Recomputes the rollups of the Activity page for the last two months
 * (ADR 0030): one document per company, metric and month, upserted. It is
 * idempotent: running it again rewrites the same documents. It is the
 * nightly job of the hosting platform, since the app has no scheduler:
 * `clevercloud/cron.json` (Clever Cloud) and `cron.json` (Scalingo) run it at
 * 04:00 UTC, an hour after the follow of production (docs/DEPLOYMENT.md).
 *
 * Usage:
 *   node scripts/activity-rollups.js
 *
 * Exits 0 on success, 1 on failure.
 */

const path = require('path');

const SERVER = path.resolve(__dirname, '..', 'packages', 'server');

/**
 * @param {Object} [params]
 * @param {Date} [params.now]
 * @returns {Promise<{computedAt: Date}>}
 *   Uses the open mongoose connection.
 */
async function recomputeRollups({ now = new Date() } = {}) {
  const rollups = require(path.join(SERVER, 'activity', 'activity.rollups.js'));
  return rollups.recomputeRecentRollups({ now });
}

/**
 * Connects when nothing is, recomputes, disconnects what it connected.
 *
 * @returns {Promise<number>} the exit code
 */
async function main({ now = new Date() } = {}) {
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
    const { computedAt } = await recomputeRollups({ now });
    // eslint-disable-next-line no-console
    console.log(`Rollups computed at ${computedAt.toISOString()}`);
    return 0;
  } catch (error) {
    // eslint-disable-next-line no-console
    console.error(error);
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

module.exports = { recomputeRollups, main };
