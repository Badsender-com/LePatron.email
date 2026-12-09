#!/usr/bin/env node
'use strict';

/**
 * Reports the share of mailings that have no company (read-only).
 *
 * The Activity page counts emails by company and ignores a mailing without
 * one (ADR 0030, no migration): run this before the release to know how many
 * figures that leaves out. It changes nothing.
 *
 * Usage:
 *   node scripts/check-mailings-without-company.js
 *
 * It scans the collection once (the field is not indexed for a null), which
 * is fine for a one-off read; run it off-peak on a large production database.
 */

const path = require('path');

const SERVER = path.resolve(__dirname, '..', 'packages', 'server');

/**
 * @returns {Promise<{total: number, withoutCompany: number, ratio: number}>}
 *   `ratio` is 0 when there is no mailing. Uses the open mongoose connection.
 */
async function mailingsWithoutCompany() {
  const { Mailings } = require(path.join(SERVER, 'common', 'models.common.js'));
  const [total, withoutCompany] = await Promise.all([
    Mailings.countDocuments({}),
    // `null` matches a missing field as well as an explicit null.
    Mailings.countDocuments({ _company: null }),
  ]);
  return { total, withoutCompany, ratio: total ? withoutCompany / total : 0 };
}

async function main() {
  const mongoose = require('mongoose');
  require('dotenv').config();
  const config = require(path.join(SERVER, 'node.config.js'));
  await mongoose.connect(config.database, {
    useNewUrlParser: true,
    useUnifiedTopology: true,
  });
  try {
    const { total, withoutCompany, ratio } = await mailingsWithoutCompany();
    // eslint-disable-next-line no-console
    console.log(
      `${withoutCompany} of ${total} mailings have no company (${(
        ratio * 100
      ).toFixed(2)} %)`
    );
  } finally {
    await mongoose.disconnect();
  }
}

if (require.main === module) {
  main().catch((error) => {
    // eslint-disable-next-line no-console
    console.error(error);
    process.exit(1);
  });
}

module.exports = { mailingsWithoutCompany };
