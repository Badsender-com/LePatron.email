#!/usr/bin/env node
'use strict';

/**
 * Builds the Activity rollups of the past (ADR 0030): the emails and the
 * custom blocks created, and the active users, in each month of a range. The
 * active users of a month before the sign-in journal begins are counted from
 * what was created or written in it (emails, custom blocks, comments); from
 * then on, the sign-ins join them. Not the templates (a total of now).
 * Idempotent: the rollups are upserted.
 *
 * Usage:
 *   node scripts/activity-rollups-backfill.js [--from YYYY-MM] [--to YYYY-MM]
 *
 * `--to` defaults to the current month, `--from` to the first month that holds
 * an email, a custom block or a comment, any company (the whole history): the
 * range is at most 240 months (20 years), a safety limit. Run it once, after
 * the release, then the nightly script keeps the last two months fresh.
 */

const path = require('path');

const SERVER = path.resolve(__dirname, '..', 'packages', 'server');

/**
 * @param {Object} params
 * @param {string} params.from 'YYYY-MM'
 * @param {string} params.to 'YYYY-MM', not before `from`, at most 240 months
 *   from it; refused (rejects) otherwise
 * @returns {Promise<{computedAt: Date, months: string[]}>}
 *   Uses the open mongoose connection.
 */
async function backfillRollups({ from, to }) {
  const rollups = require(path.join(SERVER, 'activity', 'activity.rollups.js'));
  return rollups.backfillRollupRange({ from, to });
}

// The whole history, within the safety limit; this month when there is none.
async function firstMonth(to) {
  const rollups = require(path.join(SERVER, 'activity', 'activity.rollups.js'));
  const months = require(path.join(SERVER, 'activity', 'activity.months.js'));
  const first = await rollups.oldestDataMonth();
  const widest = months.addMonths(to, -(months.MAX_MONTHS - 1));
  if (!first || first > to) return to;
  return first < widest ? widest : first;
}

function optionOf(argv, name) {
  const index = argv.indexOf(`--${name}`);
  return index === -1 ? undefined : argv[index + 1];
}

/**
 * @returns {Promise<number>} the exit code
 */
async function main({ argv = process.argv.slice(2), now = new Date() } = {}) {
  const mongoose = require('mongoose');
  const months = require(path.join(SERVER, 'activity', 'activity.months.js'));
  const to = optionOf(argv, 'to') || months.monthOf(now);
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
    const from = optionOf(argv, 'from') || (await firstMonth(to));
    const result = await backfillRollups({ from, to });
    // eslint-disable-next-line no-console
    console.log(`Rollups built for ${from} to ${to}`);
    return result ? 0 : 1;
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

module.exports = { backfillRollups, main };
