#!/usr/bin/env node
'use strict';

/**
 * Measures the Activity page at the volume of a real installation (ADR 0030):
 * about 82 500 emails over 130 months, one big company (31 000 emails), two
 * large ones and forty smaller. Synthetic data, generic names, a fixed seed.
 *
 * TEST DATABASE ONLY. It drops the database it writes to, so it refuses any
 * URI that is not on localhost or whose database name does not hold "test".
 *
 * Usage:
 *   ACTIVITY_TEST_MONGO_URI=mongodb://localhost:27017/lepatron-activity-test-volume \
 *     node scripts/activity-volume-benchmark.js [--no-seed] [--calls 25]
 *
 * It prints one JSON document: the seeded volume, then the median and p95 of
 * each measured call, the size of the answers and the `explain` of each query.
 */

const path = require('path');

const SERVER = path.resolve(__dirname, '..', 'packages', 'server');

const TOTAL_MONTHS = 130;
// Which companies were seeded, for a run with --no-seed.
const COMPANIES_FILE = path.join(
  require('os').tmpdir(),
  'activity-volume-benchmark-companies.json'
);

// A small deterministic generator (mulberry32): the same data every run.
function random(seed) {
  let a = seed;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function assertSafeTarget(uri) {
  let url;
  try {
    url = new URL(uri);
  } catch (error) {
    throw new Error('ACTIVITY_TEST_MONGO_URI is not set or not a URI');
  }
  if (!/^(localhost|127\.0\.0\.1)$/.test(url.hostname)) {
    throw new Error('Refused: the database is not on localhost');
  }
  if (!/test/i.test(url.pathname)) {
    throw new Error('Refused: the database name must hold "test"');
  }
}

// The monthly weights of a growing activity: the last month is the peak.
function curve(count, total, steepness = 5) {
  const weights = Array.from({ length: count }, (_, i) =>
    Math.exp((steepness * i) / (count - 1))
  );
  const sum = weights.reduce((a, b) => a + b, 0);
  return weights.map((w) => Math.round((w / sum) * total));
}

function monthList(count, now) {
  const list = [];
  const year = now.getUTCFullYear();
  const month = now.getUTCMonth();
  for (let i = count - 1; i >= 0; i--) {
    const d = new Date(Date.UTC(year, month - i, 1));
    list.push({ start: d.getTime(), next: Date.UTC(year, month - i + 1, 1) });
  }
  return list;
}

/**
 * The synthetic data set: companies with their users, and the documents, as
 * plain objects (no id yet for the documents, ObjectIds for the rest).
 */
function buildData({ now, ObjectId }) {
  const rand = random(20261130);
  const months = monthList(TOTAL_MONTHS, now);
  const pick = (list) => list[Math.floor(rand() * list.length)];
  const at = (month) =>
    new Date(month.start + rand() * (month.next - month.start - 1000));

  // 1 big, 2 large, 38 smaller: 82 500 emails, 9 000 blocks in all.
  const sizes = [
    { emails: 31000, blocks: 3000, comments: 4000, users: 300, span: 130 },
    { emails: 12500, blocks: 1200, comments: 900, users: 90, span: 120 },
    { emails: 10000, blocks: 900, comments: 700, users: 70, span: 110 },
  ];
  const restEmails = 82500 - 31000 - 12500 - 10000;
  const restBlocks = 9000 - 3000 - 1200 - 900;
  for (let i = 0; i < 38; i++) {
    const share = 1 / (i + 2); // a long tail
    sizes.push({ share });
  }
  const shareSum = sizes.slice(3).reduce((a, s) => a + s.share, 0);
  sizes.slice(3).forEach((s, i) => {
    s.emails = Math.max(20, Math.round((restEmails * s.share) / shareSum));
    s.blocks = Math.max(2, Math.round((restBlocks * s.share) / shareSum));
    s.comments = Math.round(s.emails / 10);
    s.users = Math.max(3, Math.round(15 + 20 * s.share * 2));
    s.span = 24 + Math.floor(rand() * 90);
    s.index = i;
  });

  const data = {
    groups: [],
    users: [],
    templates: [],
    mailings: [],
    blocks: [],
    comments: [],
    signIns: [],
    companies: [],
  };

  sizes.forEach((size, index) => {
    const company = new ObjectId();
    const name = `Volume company ${String(index + 1).padStart(2, '0')}`;
    data.groups.push({
      _id: company,
      name,
      status: 'active',
      createdAt: new Date(now.getTime() - 86400000 * 365 * 11),
    });
    const span = Math.min(size.span, TOTAL_MONTHS);
    const own = months.slice(TOTAL_MONTHS - span);
    // Users join over the first part of the span.
    const users = Array.from({ length: size.users }, (_, i) => ({
      _id: new ObjectId(),
      joined: Math.floor(rand() * own.length * 0.8),
      i,
    }));
    users.forEach((u) =>
      data.users.push({
        _id: u._id,
        name: `User ${index + 1}-${u.i + 1}`,
        email: `user-${index + 1}-${u.i + 1}@example.com`,
        _company: company,
        role: 'member',
      })
    );
    const activeIn = (m) => users.filter((u) => u.joined <= m);
    const templateIds = Array.from(
      { length: index === 0 ? 20 : 2 },
      () => new ObjectId()
    );
    templateIds.forEach((id, i) =>
      data.templates.push({
        _id: id,
        name: `Template ${index + 1}-${i + 1}`,
        _company: company,
        createdAt: at(own[0]),
      })
    );
    const perMonth = curve(own.length, size.emails);
    const blocksPerMonth = curve(own.length, size.blocks, 3);
    const commentsPerMonth = curve(own.length, size.comments, 4);
    own.forEach((month, m) => {
      const pool = activeIn(m);
      const authors = pool.length ? pool : users;
      for (let i = 0; i < perMonth[m]; i++) {
        data.mailings.push({
          name: `Email ${index + 1}-${m}-${i}`,
          _company: company,
          _user: pick(authors)._id,
          _wireframe: pick(templateIds),
          createdAt: at(month),
        });
      }
      for (let i = 0; i < blocksPerMonth[m]; i++) {
        data.blocks.push({
          name: `Block ${index + 1}-${m}-${i}`,
          _group: company,
          _user: pick(authors)._id,
          _template: pick(templateIds),
          createdAt: at(month),
        });
      }
      for (let i = 0; i < commentsPerMonth[m]; i++) {
        data.comments.push({
          _company: company,
          _mailing: new ObjectId(),
          _author: pick(authors)._id,
          text: 'A comment',
          isDeleted: false,
          createdAt: at(month),
        });
      }
      // The sign-in journal only holds the last 24 months.
      if (m >= own.length - 24) {
        const signing = authors.filter(() => rand() < 0.5);
        signing.forEach((u) => {
          const times = 1 + Math.floor(rand() * 3);
          for (let t = 0; t < times; t++) {
            data.signIns.push({
              _user: u._id,
              _company: company,
              createdAt: at(month),
            });
          }
        });
      }
    });
    data.companies.push({ id: String(company), name, emails: size.emails });
  });
  return data;
}

async function insert(model, docs) {
  const CHUNK = 5000;
  for (let i = 0; i < docs.length; i += CHUNK) {
    await model.collection.insertMany(docs.slice(i, i + CHUNK), {
      ordered: false,
    });
  }
}

function stats(samples) {
  const sorted = [...samples].sort((a, b) => a - b);
  const at = (q) =>
    sorted[Math.min(sorted.length - 1, Math.ceil(q * sorted.length) - 1)];
  const round = (n) => Math.round(n * 10) / 10;
  return {
    median: round(at(0.5)),
    p95: round(at(0.95)),
    max: round(sorted[sorted.length - 1]),
    n: sorted.length,
  };
}

async function time(calls, fn) {
  await fn(); // a warm-up, not counted
  const samples = [];
  let last;
  for (let i = 0; i < calls; i++) {
    const t = process.hrtime.bigint();
    last = await fn();
    samples.push(Number(process.hrtime.bigint() - t) / 1e6);
  }
  return { ...stats(samples), bytes: Buffer.byteLength(JSON.stringify(last)) };
}

// What a plan reads: the stages that fetch or scan, and the keys examined.
function planOf(explained) {
  const found = { stages: new Set(), keys: 0, docs: 0, returned: 0 };
  const walk = (node) => {
    if (!node || typeof node !== 'object') return;
    if (node.stage) found.stages.add(node.stage);
    if (node.executionStats) {
      found.keys = node.executionStats.totalKeysExamined;
      found.docs = node.executionStats.totalDocsExamined;
      found.returned = node.executionStats.nReturned;
    }
    Object.values(node).forEach(walk);
  };
  walk(explained);
  return {
    stages: [...found.stages].filter((s) => /SCAN|FETCH|SORT|GROUP/.test(s)),
    keysExamined: found.keys,
    docsExamined: found.docs,
  };
}

async function explainPipeline({ model, pipeline }) {
  const out = await model.aggregate(pipeline).explain('executionStats');
  return planOf(out);
}

async function main() {
  const uri = process.env.ACTIVITY_TEST_MONGO_URI;
  assertSafeTarget(uri);
  const argv = process.argv.slice(2);
  const calls = Number(argv[argv.indexOf('--calls') + 1]) || 25;
  const mongoose = require('mongoose');
  await mongoose.connect(uri, {
    useNewUrlParser: true,
    useUnifiedTopology: true,
    useCreateIndex: true,
  });
  const models = require(path.join(SERVER, 'common', 'models.common.js'));
  const months = require(path.join(SERVER, 'activity', 'activity.months.js'));
  const queries = require(path.join(SERVER, 'activity', 'activity.queries.js'));
  const service = require(path.join(SERVER, 'activity', 'activity.service.js'));
  const rollups = require(path.join(SERVER, 'activity', 'activity.rollups.js'));
  const { activeUsersByMonth } = require(path.join(
    SERVER,
    'activity',
    'activity.active-users.js'
  ));
  const now = new Date();
  const report = { now: now.toISOString(), calls };

  if (!argv.includes('--no-seed')) {
    await mongoose.connection.dropDatabase();
    const t0 = Date.now();
    const data = buildData({ now, ObjectId: mongoose.Types.ObjectId });
    await insert(models.Groups, data.groups);
    await insert(models.Users, data.users);
    await insert(models.Templates, data.templates);
    await insert(models.Mailings, data.mailings);
    await insert(models.PersonalizedBlocks, data.blocks);
    await insert(models.Comments, data.comments);
    await insert(models.SignInEvents, data.signIns);
    const tIndexes = Date.now();
    for (const model of [
      models.Mailings,
      models.Templates,
      models.PersonalizedBlocks,
      models.SignInEvents,
      models.Comments,
      models.Rollups,
      models.Users,
      models.Groups,
    ]) {
      for (const [spec, options] of model.schema.indexes()) {
        try {
          await model.collection.createIndex(spec, options);
        } catch (error) {
          if (![85, 86].includes(error.code)) throw error;
        }
      }
    }
    report.seed = {
      companies: data.groups.length,
      emails: data.mailings.length,
      blocks: data.blocks.length,
      comments: data.comments.length,
      users: data.users.length,
      templates: data.templates.length,
      signIns: data.signIns.length,
      seedMs: tIndexes - t0,
      indexesMs: Date.now() - tIndexes,
    };
    require('fs').writeFileSync(COMPANIES_FILE, JSON.stringify(data.companies));
  }
  const companies = JSON.parse(
    require('fs').readFileSync(COMPANIES_FILE, 'utf8')
  );
  const big = companies[0];
  const average = companies[Math.floor(companies.length / 2)];
  report.companies = { big: big.emails, average: average.emails };

  // Backfill 130 months for all the companies, then the nightly run.
  const allMonths = months.lastMonths ? null : null;
  const list130 = [];
  for (let i = TOTAL_MONTHS - 1; i >= 0; i--) {
    list130.push(months.addMonths(months.monthOf(now), -i));
  }
  let t = Date.now();
  await models.Rollups.deleteMany({});
  const back = await rollups.computeRollups({
    months: list130,
    metrics: ['emails', 'customBlocks', 'activeUsers'],
  });
  report.backfill130 = {
    ms: Date.now() - t,
    written: back.written,
    companies: companies.length,
  };
  t = Date.now();
  await rollups.recomputeRecentRollups({ now });
  report.nightly = { ms: Date.now() - t };

  const summaryOf = (company, count) => () =>
    service.getCompanySummary({
      companyId: company.id,
      from: months.addMonths(months.monthOf(now), -(count - 1)),
      to: months.monthOf(now),
      now,
    });
  report.company = {};
  for (const [label, company] of [
    ['big', big],
    ['average', average],
  ]) {
    report.company[label] = {};
    for (const count of [12, 24, 60, 130]) {
      report.company[label][`summary${count}`] = await time(
        calls,
        summaryOf(company, count)
      );
    }
    const peak = months.addMonths(months.monthOf(now), -1);
    report.company[label].daily = await time(calls, () =>
      service.getCompanySummary({
        companyId: company.id,
        from: peak,
        to: peak,
        now,
      })
    );
    // The oldest document of the company, per source: one indexed read each.
    const firstOf = async () => {
      const ownerFields = [
        [models.Mailings, '_company'],
        [models.PersonalizedBlocks, '_group'],
        [models.Comments, '_company'],
      ];
      const dates = await Promise.all(
        ownerFields.map(([model, field]) =>
          model
            .findOne({ [field]: mongoose.Types.ObjectId(company.id) })
            .sort({ createdAt: 1 })
            .select('createdAt')
            .lean()
        )
      );
      return dates
        .filter(Boolean)
        .map((d) => d.createdAt)
        .sort((a, b) => a - b)[0];
    };
    report.company[label].firstMonth = await time(calls, firstOf);
  }

  // The plans, on the big company, over the whole history.
  const from = months.startOfMonth(list130[0]);
  const to = months.startOfMonth(months.addMonths(list130[list130.length - 1]));
  report.explain = {
    emailsSeries130: await explainPipeline(
      queries.emailsSeries(big.id, from, to)
    ),
    customBlocksSeries130: await explainPipeline(
      queries.customBlocksSeries(big.id, from, to)
    ),
    emailsDaily1: await explainPipeline(
      queries.emailsDaily(big.id, months.startOfMonth(list130[129]), to)
    ),
  };
  queries
    .activeUsersSources(big.id, from, to)
    .forEach(({ name, model, pipeline }) => {
      report.explain[`activeUsers130.${name}`] = null;
      explainPipeline({ model, pipeline }).then((plan) => {
        report.explain[`activeUsers130.${name}`] = plan;
      });
    });
  await new Promise((resolve) => setTimeout(resolve, 3000));
  report.company.big.activeUsers130 = await time(calls, () =>
    activeUsersByMonth(big.id, from, to)
  );
  const firstOfBig = async (model, field) =>
    model
      .find({ [field]: mongoose.Types.ObjectId(big.id) })
      .sort({ createdAt: 1 })
      .limit(1)
      .explain('executionStats');
  report.explain.firstEmail = planOf(
    await firstOfBig(models.Mailings, '_company')
  );
  report.explain.firstBlock = planOf(
    await firstOfBig(models.PersonalizedBlocks, '_group')
  );
  report.explain.firstComment = planOf(
    await firstOfBig(models.Comments, '_company')
  );

  // The Platform view: 130 months, all the active companies, and 12 months.
  const platform = (count) => () =>
    service.getPlatformSummary({
      from: months.addMonths(months.monthOf(now), -(count - 1)),
      to: months.monthOf(now),
      now,
    });
  report.platform = {
    summary12: await time(calls, platform(12)),
    summary24: await time(calls, platform(24)),
    summary130: await time(calls, platform(130)),
  };
  const rollupExplain = queries.platformRollups({
    from: list130[0],
    to: list130[129],
  });
  report.explain.platformRollups130 = planOf(
    await rollupExplain.model
      .find(rollupExplain.filter)
      .explain('executionStats')
  );
  report.sizes = {
    rollups: await models.Rollups.countDocuments(),
    allMonths: allMonths,
  };
  console.log(JSON.stringify(report, null, 2));
  await mongoose.disconnect();
}

if (require.main === module) {
  main().catch((error) => {
    console.error(error.message);
    process.exit(1);
  });
}

module.exports = { assertSafeTarget, buildData, curve };
