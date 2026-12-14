#!/usr/bin/env node
'use strict';

/**
 * Measures the Activity page at the volume of a real installation (ADR 0030):
 * about 82 500 emails over 130 months, one big company (31 000 emails, over
 * 60 workspaces and their folders), two large ones and forty smaller, with
 * their custom blocks, comments, sign-ins and call errors. Synthetic data,
 * generic names, a fixed seed. `--scale 3` makes the biggest company three
 * times bigger, a margin over the real one.
 *
 * The indexes are the ones every schema declares, all of them (syncIndexes):
 * the indexes that compete for a query are what makes a plan go wrong. A run
 * with `--no-seed` after a schema changed its indexes measures the new set on
 * the same data. Besides the Activity page, it measures what shares the
 * indexes of the emails: the admin table of a company's emails sorted by
 * creation, the search across workspaces, and the cost of a write.
 *
 * TEST DATABASE ONLY. It drops the database it writes to, so it refuses any
 * URI that is not on localhost or whose database name does not hold "test".
 *
 * Usage:
 *   ACTIVITY_TEST_MONGO_URI=mongodb://localhost:27017/lepatron-activity-test-volume \
 *     node scripts/activity-volume-benchmark.js [--no-seed] [--calls 25] [--scale 1] [--out report.json]
 *
 * It prints one JSON document: the seeded volume, the indexes, the median and
 * p95 of each measured call and the size of its answer, then the `explain` of
 * each query (stages, indexes, keys and documents examined, rejected plans).
 */

const path = require('path');

const SERVER = path.resolve(__dirname, '..', 'packages', 'server');

const TOTAL_MONTHS = 130;
// Which companies were seeded in a database, for a run with --no-seed.
const companiesFileOf = (uri) =>
  path.join(
    require('os').tmpdir(),
    `activity-volume-benchmark-${new URL(uri).pathname.slice(1)}.json`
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

// How the emails of a company are spread: the biggest one over many
// workspaces, each with folders and subfolders, as a real big company is;
// the others over a few. A quarter of the emails sit at a workspace's root.
const PLACES = {
  big: { workspaces: 60, folders: 5, subfolders: 2 },
  other: { workspaces: 3, folders: 2, subfolders: 0 },
};
const TAGS = Array.from({ length: 12 }, (_, i) => `tag-${i + 1}`);
// What an email and a template weigh besides their small fields: the content
// they hold, so that reading a document costs what it costs in production
// (smaller than real content, enough to make a fetch visible).
const EMAIL_CONTENT = 'x'.repeat(1024);
const TEMPLATE_MARKUP = 'm'.repeat(100 * 1024);

/**
 * The synthetic data set: companies with their users, workspaces and folders,
 * and the documents, as plain objects (no id yet for most documents,
 * ObjectIds for the rest).
 *
 * @param {Object} params
 * @param {Date} params.now
 * @param {Function} params.ObjectId
 * @param {number} [params.scale=1] multiplies the biggest company's emails,
 *   blocks, comments, users and logs (3 for a margin over the real one)
 */
function buildData({ now, ObjectId, scale = 1 }) {
  const rand = random(20261130);
  const months = monthList(TOTAL_MONTHS, now);
  const pick = (list) => list[Math.floor(rand() * list.length)];
  const at = (month) =>
    new Date(month.start + rand() * (month.next - month.start - 1000));

  // 1 big, 2 large, 38 smaller: 82 500 emails, 9 000 blocks in all (scale 1).
  const sizes = [
    {
      emails: 31000 * scale,
      blocks: 3000 * scale,
      comments: 4000 * scale,
      users: 300 * scale,
      span: 130,
    },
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
    workspaces: [],
    folders: [],
    templates: [],
    mailings: [],
    blocks: [],
    comments: [],
    signIns: [],
    logs: [],
    companies: [],
  };

  sizes.forEach((size, index) => {
    const company = new ObjectId();
    const name = `Volume company ${String(index + 1).padStart(2, '0')}`;
    data.groups.push({
      _id: company,
      name,
      status: 'active',
      userHasAccessToAllWorkspaces: true,
      createdAt: new Date(now.getTime() - 86400000 * 365 * 11),
    });
    const span = Math.min(size.span, TOTAL_MONTHS);
    const own = months.slice(TOTAL_MONTHS - span);
    // Users join over the first part of the span.
    const users = Array.from({ length: size.users }, (_, i) => ({
      _id: new ObjectId(),
      joined: Math.floor(rand() * own.length * 0.8),
      name: `User ${index + 1}-${i + 1}`,
      i,
    }));
    users.forEach((u) =>
      data.users.push({
        _id: u._id,
        name: u.name,
        email: `user-${index + 1}-${u.i + 1}@example.com`,
        _company: company,
        role: 'member',
      })
    );
    // Where its emails go: a workspace's root, or one of its folders.
    const places = [];
    const layout = index === 0 ? PLACES.big : PLACES.other;
    for (let w = 0; w < layout.workspaces; w++) {
      const workspace = new ObjectId();
      data.workspaces.push({
        _id: workspace,
        name: `Workspace ${index + 1}-${w + 1}`,
        _company: company,
        _users: [],
      });
      places.push({ _workspace: workspace, _parentFolder: null });
      for (let f = 0; f < layout.folders; f++) {
        const folder = new ObjectId();
        data.folders.push({
          _id: folder,
          name: `Folder ${f + 1}`,
          _workspace: workspace,
        });
        places.push({ _workspace: null, _parentFolder: folder });
        for (let sub = 0; sub < layout.subfolders; sub++) {
          const subfolder = new ObjectId();
          data.folders.push({
            _id: subfolder,
            name: `Subfolder ${sub + 1}`,
            _parentFolder: folder,
          });
          places.push({ _workspace: null, _parentFolder: subfolder });
        }
      }
    }
    const roots = places.filter((place) => place._workspace);
    const placeOf = () => (rand() < 0.25 ? pick(roots) : pick(places));
    const activeIn = (m) => users.filter((u) => u.joined <= m);
    const templates = Array.from({ length: index === 0 ? 20 : 2 }, (_, i) => ({
      _id: new ObjectId(),
      name: `Template ${index + 1}-${i + 1}`,
    }));
    templates.forEach((template) =>
      data.templates.push({
        ...template,
        _company: company,
        markup: TEMPLATE_MARKUP,
        createdAt: at(own[0]),
      })
    );
    const perMonth = curve(own.length, size.emails);
    const blocksPerMonth = curve(own.length, size.blocks, 3);
    const commentsPerMonth = curve(own.length, size.comments, 4);
    const logsPerMonth = curve(own.length, Math.round(size.emails / 20), 4);
    own.forEach((month, m) => {
      const pool = activeIn(m);
      const authors = pool.length ? pool : users;
      for (let i = 0; i < perMonth[m]; i++) {
        const author = pick(authors);
        const template = pick(templates);
        const createdAt = at(month);
        const updatedAt = new Date(
          Math.min(
            now.getTime() - 1000,
            createdAt.getTime() + rand() * 30 * 86400000
          )
        );
        data.mailings.push({
          name: `Email ${index + 1}-${m}-${i}`,
          _company: company,
          _user: author._id,
          author: author.name,
          _wireframe: template._id,
          wireframe: template.name,
          ...placeOf(),
          tags: TAGS.filter(() => rand() < 0.1),
          // One email in 25 was exported to an ESP.
          espIds:
            rand() < 0.04
              ? [
                  {
                    profileId: new ObjectId(),
                    campaignId: `${index}-${m}-${i}`,
                    exportedAt: updatedAt,
                  },
                ]
              : [],
          data: { content: EMAIL_CONTENT },
          createdAt,
          updatedAt,
        });
      }
      for (let i = 0; i < blocksPerMonth[m]; i++) {
        data.blocks.push({
          name: `Block ${index + 1}-${m}-${i}`,
          _group: company,
          _user: pick(authors)._id,
          _template: pick(templates)._id,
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
      // The call errors: one in ten written without a user, so with no
      // company.
      for (let i = 0; i < logsPerMonth[m]; i++) {
        const withUser = rand() >= 0.1;
        data.logs.push({
          _user: withUser ? pick(authors)._id : null,
          _company: withUser ? company : null,
          query: '{"url":"https://esp.example.test/soap"}',
          responseStatus: 502,
          response: '{"message":"Bad gateway"}',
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
    data.companies.push({
      id: String(company),
      name,
      emails: size.emails,
      template: String(templates[0]._id),
    });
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

// The stages and the indexes of a plan, down its inputs.
function stagesOf(plan) {
  if (!plan) return [];
  const inner = [plan.inputStage, plan.queryPlan, ...(plan.inputStages || [])];
  return [plan.stage, ...inner.flatMap(stagesOf)].filter(Boolean);
}
function indexesOf(plan) {
  if (!plan) return [];
  const inner = [plan.inputStage, plan.queryPlan, ...(plan.inputStages || [])];
  return [plan.indexName, ...inner.flatMap(indexesOf)].filter(Boolean);
}
const unique = (list) => [...new Set(list)];

/**
 * What a plan reads: its stages (scans, fetches, sorts), the indexes it uses,
 * the keys and documents it examined, and the plans it beat, by their indexes.
 * Takes the `explain('executionStats')` of a find or of an aggregation.
 */
function planOf(explained) {
  const doc = [].concat(explained)[0];
  const cursor = doc.stages ? doc.stages[0].$cursor : doc;
  const { queryPlanner, executionStats = {} } = cursor;
  const winning = queryPlanner.winningPlan;
  return {
    stages: unique(stagesOf(winning)).filter((stage) =>
      /SCAN|FETCH|SORT|PROJECTION_COVERED|DISTINCT/.test(stage)
    ),
    indexes: unique(indexesOf(winning)),
    keysExamined: executionStats.totalKeysExamined,
    docsExamined: executionStats.totalDocsExamined,
    returned: executionStats.nReturned,
    rejected: (queryPlanner.rejectedPlans || []).map(
      (plan) => unique(indexesOf(plan)).join('+') || stagesOf(plan).pop()
    ),
  };
}

async function explainPipeline({ model, pipeline }) {
  return planOf(await model.aggregate(pipeline).explain('executionStats'));
}

async function explainFind({ model, filter, sort, limit, skip, select, hint }) {
  const query = model.find(filter);
  if (select) query.select(select);
  if (sort) query.sort(sort);
  if (skip) query.skip(skip);
  if (limit) query.limit(limit);
  if (hint) query.hint(hint);
  return planOf(await query.explain('executionStats'));
}

/**
 * Makes the indexes of every collection exactly the ones the schemas declare
 * (all the models, not only the Activity ones: the indexes that compete for a
 * query are what makes a plan go wrong): the others are dropped, the missing
 * ones built. A run on the same data after a schema changes its indexes
 * measures the new set.
 */
async function syncIndexes(mongoose) {
  const sameKeys = (a, b) => JSON.stringify(a) === JSON.stringify(b);
  for (const model of Object.values(mongoose.models)) {
    const declared = model.schema.indexes();
    const existing = await model.collection.indexes().catch(() => []);
    for (const index of existing) {
      if (index.name === '_id_') continue;
      if (!declared.some(([spec]) => sameKeys(spec, index.key))) {
        await model.collection.dropIndex(index.name);
      }
    }
    for (const [spec, options] of declared) {
      try {
        await model.collection.createIndex(spec, options);
      } catch (error) {
        if (![85, 86].includes(error.code)) throw error;
      }
    }
  }
}

async function main() {
  const uri = process.env.ACTIVITY_TEST_MONGO_URI;
  assertSafeTarget(uri);
  const argv = process.argv.slice(2);
  const option = (name) =>
    argv.includes(`--${name}`) ? argv[argv.indexOf(`--${name}`) + 1] : null;
  const calls = Number(option('calls')) || 25;
  const scale = Number(option('scale')) || 1;
  const mongoose = require('mongoose');
  // The indexes are the benchmark's business (syncIndexes), not Mongoose's
  // at start: a build would run during the seed.
  mongoose.set('autoIndex', false);
  await mongoose.connect(uri, {
    useNewUrlParser: true,
    useUnifiedTopology: true,
    useCreateIndex: true,
    autoIndex: false,
  });
  const models = require(path.join(SERVER, 'common', 'models.common.js'));
  const months = require(path.join(SERVER, 'activity', 'activity.months.js'));
  const queries = require(path.join(SERVER, 'activity', 'activity.queries.js'));
  const service = require(path.join(SERVER, 'activity', 'activity.service.js'));
  const platformService = require(path.join(
    SERVER,
    'activity',
    'activity.platform.service.js'
  ));
  const rollups = require(path.join(SERVER, 'activity', 'activity.rollups.js'));
  const { ObjectId } = mongoose.Types;
  const now = option('now') ? new Date(option('now')) : new Date();
  const report = { now: now.toISOString(), calls, scale };

  if (!argv.includes('--no-seed')) {
    await mongoose.connection.dropDatabase();
    const t0 = Date.now();
    const data = buildData({ now, ObjectId, scale });
    await insert(models.Groups, data.groups);
    await insert(models.Users, data.users);
    await insert(models.Workspaces, data.workspaces);
    await insert(models.Folders, data.folders);
    await insert(models.Templates, data.templates);
    await insert(models.Mailings, data.mailings);
    await insert(models.PersonalizedBlocks, data.blocks);
    await insert(models.Comments, data.comments);
    await insert(models.SignInEvents, data.signIns);
    await insert(models.Logs, data.logs);
    report.seed = {
      companies: data.groups.length,
      emails: data.mailings.length,
      blocks: data.blocks.length,
      comments: data.comments.length,
      users: data.users.length,
      workspaces: data.workspaces.length,
      folders: data.folders.length,
      templates: data.templates.length,
      signIns: data.signIns.length,
      logs: data.logs.length,
      seedMs: Date.now() - t0,
    };
    require('fs').writeFileSync(
      companiesFileOf(uri),
      JSON.stringify({ now: now.toISOString(), companies: data.companies })
    );
  }
  const seeded = JSON.parse(
    require('fs').readFileSync(companiesFileOf(uri), 'utf8')
  );
  // A run on seeded data measures at the date of the seed: the same months.
  const at = argv.includes('--no-seed') ? new Date(seeded.now) : now;
  report.now = at.toISOString();
  const { companies } = seeded;
  const tIndexes = Date.now();
  await syncIndexes(mongoose);
  report.indexesMs = Date.now() - tIndexes;
  report.indexes = {};
  for (const [name, model] of [
    ['creations', models.Mailings],
    ['personalizedblocks', models.PersonalizedBlocks],
    ['wireframes', models.Templates],
    ['logs', models.Logs],
  ]) {
    report.indexes[name] = (await model.collection.indexes()).map(
      (index) => index.name
    );
  }

  const big = companies[0];
  const bigId = ObjectId(big.id);
  report.company = { emails: big.emails };
  const thisMonth = months.monthOf(at);
  const peak = months.addMonths(thisMonth, -1);
  const fromMonth = (count) => months.addMonths(thisMonth, -(count - 1));
  const list130 = Array.from({ length: TOTAL_MONTHS }, (_, i) =>
    months.addMonths(thisMonth, -(TOTAL_MONTHS - 1 - i))
  );
  const range = (first, last) => ({
    from: months.startOfMonth(first),
    to: months.startOfMonth(months.addMonths(last)),
  });

  // Where the deep pages start: 40 pages of 25 into the emails of the peak
  // month, and 200 pages of 25 into the admin listing.
  let deepEmails;
  {
    let cursor;
    for (let i = 0; i < 40; i++) {
      const page = await service.listEmails({
        companyId: big.id,
        month: peak,
        cursor,
      });
      if (!page.nextCursor) break;
      cursor = page.nextCursor;
    }
    deepEmails = cursor;
  }
  const decoded = (cursor) => {
    const { t, i } = JSON.parse(
      Buffer.from(cursor, 'base64url').toString('utf8')
    );
    return { createdAt: new Date(t), id: i };
  };

  // What the search across workspaces reads (mailing-search.service.js), for
  // a user who reads every workspace of the company: its workspaces, their
  // folders, then the page and its count.
  const readable = async () => {
    const workspaces = await models.Workspaces.find({ _company: bigId })
      .select('name _company _users')
      .lean();
    const roots = await models.Folders.find({
      _workspace: { $in: workspaces.map((w) => w._id) },
      _parentFolder: null,
    })
      .select('_id')
      .lean();
    const subs = await models.Folders.find({
      _parentFolder: { $in: roots.map((f) => f._id) },
    })
      .select('_id')
      .lean();
    return {
      _company: bigId,
      $or: [
        { _parentFolder: { $in: [...roots, ...subs].map((f) => f._id) } },
        {
          _workspace: { $in: workspaces.map((w) => w._id) },
          _parentFolder: null,
        },
      ],
    };
  };
  const scopeFilter = await readable();
  const search = (sortBy) => async () =>
    models.Mailings.findForApiWithPagination({
      ...(await readable()),
      paginationJSON: {
        page: 1,
        itemsPerPage: 25,
        sortBy: [sortBy],
        sortDesc: [true],
      },
      filtersJSON: {},
      maxTimeMS: 5000,
    });
  const NAME_INDEX = {
    _company: 1,
    name: 1,
    _id: 1,
    _parentFolder: 1,
    _workspace: 1,
  };
  const named = {
    model: models.Mailings,
    filter: { _company: bigId, name: { $regex: 'email 1-12', $options: 'i' } },
    select: { _id: 1, _parentFolder: 1, _workspace: 1 },
    hint: NAME_INDEX,
  };
  // The admin table of a company's emails (group.controller readMailings),
  // sorted by creation, newest first: a page and the count.
  const ADMIN_PROJECTION =
    'name _company _user author _wireframe wireframe tags updatedAt createdAt';
  const adminList = (skip) => ({
    model: models.Mailings,
    filter: { _company: bigId },
    select: ADMIN_PROJECTION,
    sort: { createdAt: -1 },
    skip,
    limit: 25,
  });
  const runFind = (q) => () => {
    const query = q.model.find(q.filter);
    if (q.select) query.select(q.select);
    if (q.sort) query.sort(q.sort);
    if (q.skip) query.skip(q.skip);
    if (q.limit) query.limit(q.limit);
    if (q.hint) query.hint(q.hint);
    return query.lean();
  };

  const timed = {};
  const measure = async (name, fn, n = calls) => {
    timed[name] = await time(n, fn);
  };
  const summary = (count) => () =>
    service.getCompanySummary({
      companyId: big.id,
      from: fromMonth(count),
      to: thisMonth,
      now: at,
    });
  await measure('summary12', summary(12));
  await measure('summary60', summary(60));
  await measure('summary130', summary(130));
  await measure('daily', () =>
    service.getCompanySummary({
      companyId: big.id,
      from: peak,
      to: peak,
      now: at,
    })
  );
  await measure('emailsFirstPage', () =>
    service.listEmails({ companyId: big.id, month: peak })
  );
  await measure('emailsDeepPage', () =>
    service.listEmails({ companyId: big.id, month: peak, cursor: deepEmails })
  );
  await measure('emailsOfTemplate', () =>
    service.listEmails({
      companyId: big.id,
      month: peak,
      templateId: big.template,
    })
  );
  await measure('espExports', () =>
    service.listEspExports({ companyId: big.id })
  );
  await measure('customBlocks', () =>
    service.listCustomBlocks({ companyId: big.id })
  );
  await measure('customBlocksOfTemplate', () =>
    service.listCustomBlocks({ companyId: big.id, templateId: big.template })
  );
  await measure('logs', () => service.listLogs({ companyId: big.id }));
  await measure('adminListFirstPage', async () =>
    Promise.all([
      runFind(adminList(0))(),
      models.Mailings.countDocuments({ _company: bigId }),
    ])
  );
  await measure('adminListDeepPage', runFind(adminList(5000)));
  await measure('searchByUpdate', search('updatedAt'));
  await measure('searchByCreation', search('createdAt'));
  await measure('searchByName', runFind(named));
  await measure('rollupsNightly', () =>
    rollups.recomputeRecentRollups({ now: at })
  );
  await measure(
    'rollupsBackfill130',
    () =>
      rollups.computeRollups({
        months: list130,
        metrics: ['emails', 'customBlocks', 'activeUsers'],
      }),
    Math.min(calls, 10)
  );

  // The Platform view reads the rollups the runs above wrote.
  const platform = (count) => () =>
    platformService.getPlatformSummary({
      from: fromMonth(count),
      to: thisMonth,
      now: at,
    });
  await measure('platform12', platform(12));
  await measure('platform130', platform(130));

  // A write: 1 000 emails of the biggest company inserted, then deleted.
  const writes = { insert: [], delete: [] };
  for (let round = 0; round < 5; round++) {
    const docs = Array.from({ length: 1000 }, (_, i) => ({
      _id: new ObjectId(),
      name: `Written ${round}-${i}`,
      _company: bigId,
      _user: new ObjectId(),
      author: 'Writer',
      _wireframe: ObjectId(big.template),
      wireframe: 'Template',
      _workspace: scopeFilter.$or[1]._workspace.$in[0],
      _parentFolder: null,
      tags: [],
      espIds: [],
      data: { content: EMAIL_CONTENT },
      createdAt: at,
      updatedAt: at,
    }));
    let t = process.hrtime.bigint();
    await models.Mailings.collection.insertMany(docs, { ordered: false });
    writes.insert.push(Number(process.hrtime.bigint() - t) / 1e6);
    t = process.hrtime.bigint();
    await models.Mailings.collection.deleteMany({
      _id: { $in: docs.map((d) => d._id) },
    });
    writes.delete.push(Number(process.hrtime.bigint() - t) / 1e6);
  }
  timed.write1000Insert = stats(writes.insert);
  timed.write1000Delete = stats(writes.delete);
  report.timings = timed;

  // The plans, on the biggest company.
  const all = range(list130[0], thisMonth);
  const twelve = range(fromMonth(12), thisMonth);
  const month = range(peak, peak);
  const plans = {
    emailsSeries130: queries.emailsSeries(big.id, all.from, all.to),
    emailsSeries12: queries.emailsSeries(big.id, twelve.from, twelve.to),
    emailsSeriesOfTemplate130: queries.emailsSeries(
      big.id,
      all.from,
      all.to,
      big.template
    ),
    emailsDaily: queries.emailsDaily(big.id, month.from, month.to),
    customBlocksSeries130: queries.customBlocksSeries(big.id, all.from, all.to),
    customBlocksSeriesOfTemplate130: queries.customBlocksSeries(
      big.id,
      all.from,
      all.to,
      big.template
    ),
  };
  queries.activeUsersSources(big.id, all.from, all.to).forEach((source) => {
    plans[`activeUsers130.${source.name}`] = source;
  });
  report.explain = {};
  for (const [name, query] of Object.entries(plans)) {
    report.explain[name] = await explainPipeline(query);
  }
  const finds = {
    emailsFirstPage: queries.emailsPage(big.id, peak, null, 26),
    emailsDeepPage: queries.emailsPage(big.id, peak, decoded(deepEmails), 26),
    emailsOfTemplate: queries.emailsPage(big.id, peak, null, 26, big.template),
    espExports: queries.espExportsPage(big.id, null, 26),
    customBlocks: queries.customBlocksPage(big.id, null, null, 26),
    customBlocksOfTemplate: queries.customBlocksPage(
      big.id,
      big.template,
      null,
      26
    ),
    logs: queries.logsPage(big.id, null, 26),
    templatesAvailable: queries.templatesAvailable(big.id),
    templateOptions: queries.templateOptions(big.id),
    adminListFirstPage: adminList(0),
    adminListDeepPage: adminList(5000),
    searchByUpdate: {
      model: models.Mailings,
      filter: scopeFilter,
      sort: { updatedAt: -1 },
      limit: 25,
    },
    searchByCreation: {
      model: models.Mailings,
      filter: scopeFilter,
      sort: { createdAt: -1 },
      limit: 25,
    },
    searchByName: named,
  };
  queries.firstActivity(big.id).forEach((query, i) => {
    finds[`firstActivity.${['emails', 'blocks', 'comments'][i]}`] = {
      ...query,
      sort: { createdAt: 1 },
      limit: 1,
      select: 'createdAt',
    };
  });
  for (const [name, query] of Object.entries(finds)) {
    report.explain[name] = await explainFind(query);
  }
  report.sizes = { rollups: await models.Rollups.countDocuments() };
  // The models log their reads on the standard output: `--out` keeps the
  // report apart.
  const out = JSON.stringify(report, null, 2);
  if (option('out')) require('fs').writeFileSync(option('out'), out);
  else console.log(out);
  await mongoose.disconnect();
}

if (require.main === module) {
  main().catch((error) => {
    console.error(error);
    process.exit(1);
  });
}

module.exports = { assertSafeTarget, buildData, curve };
