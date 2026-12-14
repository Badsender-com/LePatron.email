#!/usr/bin/env node
'use strict';

/**
 * Seeds a light, realistic data set for the company "Second client" of the
 * local dev database, so that the Activity page (Company and Platform views,
 * lists, CSV exports) shows something else than zeros.
 *
 * Usage:
 *   node scripts/seed-activity-demo.js            create or update the data
 *   node scripts/seed-activity-demo.js --reset    delete the seeded data only
 *
 * Then feed the Platform view, which reads the rollups:
 *   node scripts/activity-rollups.js
 *   node scripts/activity-rollups-backfill.js
 *
 * What it creates, all for the one company named "Second client" (its status
 * and its other data are left alone):
 *   - 6 users, `seed-<role>@example.com`, with no password (they cannot sign
 *     in): company admin, tech admin, writer, regular user, reviewer and a
 *     deactivated regular user;
 *   - 3 templates, 5 ESP profiles of 4 types (placeholder key), 3 folders in the
 *     company's first workspace;
 *   - about 70 emails over the last 14 months, uneven (one empty month, one
 *     peak), some exported to an ESP, 12 custom blocks, 26 comments and
 *     review decisions over the last 12 months, 30 call errors (3 without a user), and
 *     sign-in events of 5 users over the last 6 months (the earlier months
 *     have active users from what was created and written only).
 *
 * Every document it creates is recognizable: a name starting with `[seed]`
 * (emails, templates, blocks, comments, folders, profiles, log queries) or an e-mail
 * `seed-*@example.com` (users, and the sign-in events of those users).
 * `--reset` removes exactly those documents of that company, nothing else. It
 * does not touch the rollups: run the two rollup scripts again afterwards.
 *
 * Idempotent: the data is generated from a fixed seed and written by upsert
 * on a natural key, so running it again duplicates nothing (the dates of the
 * current month move with the day it runs).
 *
 * Guards: it refuses to run when NODE_ENV is production, when the database is
 * not on localhost, and unless exactly one company is named "Second client".
 */

const path = require('path');

const SERVER = path.resolve(__dirname, '..', 'packages', 'server');

const COMPANY_NAME = 'Second client';
const MARK = '[seed]';
const MARKED = /^\[seed\]/;
const SEED_EMAIL = /^seed-[a-z-]+@example\.com$/;
const LOCAL_HOSTS = ['localhost', '127.0.0.1', '[::1]'];

/**
 * Refuses a target that is not a local dev database.
 *
 * @param {Object} params
 * @param {string} params.nodeEnv
 * @param {string} params.uri the Mongo connection string
 * @throws {Error} when the target may be a real one
 */
function assertSafeTarget({ nodeEnv, uri }) {
  if (nodeEnv === 'production') {
    throw new Error('Refusing to seed: NODE_ENV is production.');
  }
  const match = /^mongodb:\/\/(?:[^@/]*@)?([^/?]+)/.exec(uri || '');
  const hosts = match ? match[1].split(',') : [];
  const local = (host) => LOCAL_HOSTS.includes(host.replace(/:\d+$/, ''));
  if (!hosts.length || !hosts.every(local)) {
    throw new Error(
      'Refusing to seed: the database is not on localhost / 127.0.0.1.'
    );
  }
}

// A small deterministic generator: the same seed, the same data set.
function randomFrom(seed) {
  let state = seed >>> 0;
  return function next() {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = state;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const USERS = [
  { key: 'admin', role: 'company_admin', name: 'Alix Admin' },
  { key: 'tech-admin', role: 'company_admin_tech', name: 'Tess Tech' },
  { key: 'writer', role: 'writer', name: 'Wren Writer' },
  { key: 'regular', role: 'regular_user', name: 'Rowan Regular' },
  { key: 'reviewer', role: 'reviewer', name: 'Remy Reviewer' },
  {
    key: 'deactivated',
    role: 'regular_user',
    name: 'Dana Deactivated',
    isDeactivated: true,
  },
];
const AUTHORS = ['admin', 'tech-admin', 'writer', 'regular'];

const TEMPLATES = [
  { key: 'newsletter', name: `${MARK} Newsletter` },
  { key: 'promotion', name: `${MARK} Promotion` },
  { key: 'welcome', name: `${MARK} Welcome series` },
];

const PROFILES = [
  { key: 'brevo', name: `${MARK} Brevo`, type: 'SENDINBLUE' },
  { key: 'actito', name: `${MARK} Actito`, type: 'ACTITO' },
  { key: 'adobe-marketing', name: `${MARK} Marketing`, type: 'ADOBE' },
  { key: 'adobe-one-shot', name: `${MARK} Delivery One Shot`, type: 'ADOBE' },
  { key: 'dsc', name: `${MARK} DSC`, type: 'DSC' },
];

// An export to a profile that was deleted since: the list shows an Unknown
// connector. Not a profile of the seed: its id is written, no document.
// The day the date of an ESP export started to be stored, in the demo.
const EXPORT_DATE_SINCE = new Date('2026-06-01T00:00:00Z');
const GONE_PROFILE = 'gone';
const GONE_PROFILE_ID = '5eed000000000000000d0d0d';

// A campaign reference as each connector gives it: a number, a code, or (for
// a delivery created by name) a long text.
const CAMPAIGNS = {
  brevo: (n) => 3081 + n,
  actito: (n) => `C-${4100 + n}`,
  'adobe-marketing': (n) => `Spring newsletter delivery one shot no. ${n}`,
  'adobe-one-shot': (n) => `DM${5200 + n}`,
  dsc: (n) => 9000 + n,
};

const FOLDERS = [
  { key: 'campaigns', name: `${MARK} Campaigns` },
  { key: 'newsletters', name: `${MARK} Newsletters` },
  { key: 'spring', name: `${MARK} Spring`, parent: 'campaigns' },
];

// Emails per month, oldest first, over the last 14 months: an uneven
// activity with an empty month (the sixth) and a peak (the third from last).
const EMAILS_PER_MONTH = [2, 3, 4, 5, 6, 0, 4, 7, 5, 6, 3, 14, 7, 5];

const TOPICS = [
  'Spring sale, 20% off',
  'Welcome aboard',
  'Product launch',
  'Monthly digest',
  'Last chance "reminder"',
  'Event invitation',
  'Customer survey',
  'Holiday opening hours',
  'New collection',
  'Loyalty rewards',
  'Webinar replay',
  'Back in stock',
];

const BLOCK_CATEGORIES = ['Header', 'Footer', 'Product', 'Promo', 'Text'];
const BLOCK_NAMES = [
  'Hero banner',
  'Footer legal',
  'Product grid',
  'Promo strip',
  'Intro text',
  'Two columns',
  'Call to action',
  'Social links',
  'Header logo',
  'Testimonial',
  'Price table',
  'Signature',
];

// Statuses and short bodies of a provider's answers: no secret, no address.
// The call log holds the errors of failed calls to an ESP, nothing else: the
// Adobe connector writes a log only when a call fails (a successful call
// leaves none), so the seed has no 2xx status.
const LOG_ANSWERS = [
  [400, '{"code":"invalid_parameter","message":"sender is not valid"}'],
  [400, '{"message":"invalid client_id parameter"}'],
  [401, '{"code":"unauthorized","message":"Key not found"}'],
  [403, '{"code":"forbidden","message":"Access denied"}'],
  [429, '{"code":"too_many_requests","message":"Rate limit reached"}'],
  [500, '{"code":"internal_error","message":"Try again later"}'],
  [502, 'Bad Gateway'],
  [503, 'Service Unavailable'],
];
const LOG_CALLS = [
  'SOAP nms:delivery Write',
  'SOAP xtk:queryDef ExecuteQuery',
  'POST /jsp/uploadFile.jsp',
  'POST /ims/token',
];
// The last logs of the set have no user: errors written without one (older
// logs, notably), which belong to no company.
const LOGS_WITHOUT_USER = 3;

// Active users per month, from the sixth month before now to the current one.
const SIGN_INS_PER_MONTH = [
  ['admin', 'writer', 'deactivated'],
  ['admin'],
  ['admin', 'writer', 'regular'],
  ['admin', 'tech-admin', 'writer', 'regular'],
  ['admin', 'writer', 'regular'],
  ['admin', 'tech-admin'],
];

const pad = (n) => String(n).padStart(2, '0');

// A date inside a month, in UTC, away from the edges: the Paris month is the
// same. The current month is kept in the past.
function dateIn(month, random, now) {
  const [year, monthNumber] = month.split('-').map(Number);
  const isCurrent =
    month === `${now.getUTCFullYear()}-${pad(now.getUTCMonth() + 1)}`;
  const lastDay = isCurrent
    ? Math.max(1, Math.min(27, now.getUTCDate() - 1))
    : 27;
  const day = 1 + Math.floor(random() * lastDay);
  return new Date(
    Date.UTC(
      year,
      monthNumber - 1,
      day,
      8 + Math.floor(random() * 10),
      Math.floor(random() * 60),
      Math.floor(random() * 60)
    )
  );
}

/**
 * The whole data set as plain values, with symbolic keys for the references
 * (users, templates, folders, profiles): pure, no database.
 *
 * @param {Object} [params]
 * @param {Date} [params.now]
 */
function buildDataset({ now = new Date() } = {}) {
  const months = require(path.join(SERVER, 'activity', 'activity.months.js'));
  const random = randomFrom(20261130);
  const pick = (list) => list[Math.floor(random() * list.length)];

  const monthsList = months.lastMonths(EMAILS_PER_MONTH.length, now);
  const emails = [];
  monthsList.forEach((month, index) => {
    for (let i = 0; i < EMAILS_PER_MONTH[index]; i++) {
      const n = emails.length + 1;
      const topic = TOPICS[n % TOPICS.length];
      emails.push({
        name: `${MARK} ${topic} ${n}`,
        author: pick(AUTHORS),
        template: pick(TEMPLATES).key,
        // A fifth of the emails sit at the root of the workspace.
        folder: random() < 0.2 ? null : pick(FOLDERS).key,
        createdAt: dateIn(month, random, now),
      });
    }
  });
  // Some emails were exported to an ESP, each time to the next profile, so
  // that every connector shows; the first of them to two profiles, the
  // second to a profile that is gone.
  const keys = PROFILES.map(({ key }) => key);
  emails
    .filter((_, index) => index % 7 === 3)
    .forEach((email, index) => {
      const key = keys[index % keys.length];
      email.exports =
        index === 0
          ? [
              { profile: 'brevo', campaign: CAMPAIGNS.brevo(index) },
              { profile: 'actito', campaign: CAMPAIGNS.actito(index) },
            ]
          : index === 1
          ? [{ profile: GONE_PROFILE, campaign: 7000 + index }]
          : [{ profile: key, campaign: CAMPAIGNS[key](index) }];
    });

  const blockMonths = monthsList.slice(-10);
  const blocks = BLOCK_NAMES.map((name, index) => ({
    name: `${MARK} ${name}`,
    category: BLOCK_CATEGORIES[index % BLOCK_CATEGORIES.length],
    author: pick(AUTHORS),
    template: pick(TEMPLATES).key,
    createdAt: dateIn(blockMonths[index % blockMonths.length], random, now),
  }));

  const logs = Array.from({ length: 30 }, (_, index) => {
    const [status, body] = pick(LOG_ANSWERS);
    const query = `${MARK} ${pick(LOG_CALLS)} #${index + 1}`;
    const author = pick(AUTHORS);
    return {
      query,
      user: index >= 30 - LOGS_WITHOUT_USER ? null : author,
      status,
      body,
      createdAt: dateIn(pick(monthsList.slice(-5)), random, now),
    };
  });

  const signIns = [];
  const signInMonths = monthsList.slice(-SIGN_INS_PER_MONTH.length);
  signInMonths.forEach((month, index) => {
    SIGN_INS_PER_MONTH[index].forEach((user) => {
      const count = 1 + Math.floor(random() * 4);
      for (let i = 0; i < count; i++) {
        signIns.push({ user, createdAt: dateIn(month, random, now) });
      }
    });
  });

  // Comments and review decisions on some emails, over the last twelve months,
  // by several authors: the months before the first sign-in have only these,
  // the emails and the blocks to give active users. Generated last, so that
  // the dates above do not move.
  const reviewers = ['reviewer', 'admin', 'writer', 'regular'];
  const comments = Array.from({ length: 26 }, (_, index) => {
    const email = pick(emails);
    return {
      text: `${MARK} Comment ${index + 1}`,
      email: email.name,
      author: pick(reviewers),
      decision:
        index % 5 === 4 ? pick(['approved', 'changes_requested']) : null,
      createdAt: dateIn(pick(monthsList.slice(-12)), random, now),
    };
  });

  return { months: monthsList, emails, blocks, logs, signIns, comments };
}

const seedEmailOf = (key) => `seed-${key}@example.com`;

/**
 * Writes the data set. Everything is an upsert on a natural key, in the
 * native driver so that the dates it sets are the ones stored.
 */
async function seed({ company, models }) {
  const dataset = buildDataset();
  const companyId = company._id;
  const stats = {};
  const bump = (name, result) => {
    const entry = (stats[name] = stats[name] || { created: 0, updated: 0 });
    entry.created += result.upsertedCount || 0;
    entry.updated += result.modifiedCount || 0;
  };
  const upsertAll = async (name, collection, rows) => {
    if (!rows.length) return;
    const result = await collection.bulkWrite(
      rows.map(({ filter, set, onInsert }) => ({
        updateOne: {
          filter,
          update: { $set: set, $setOnInsert: { __v: 0, ...onInsert } },
          upsert: true,
        },
      })),
      { ordered: false }
    );
    bump(name, result);
  };
  const now = new Date();

  const workspace = await models.Workspaces.findOne({ _company: companyId })
    .sort({ createdAt: 1 })
    .lean();
  if (!workspace) throw new Error(`${COMPANY_NAME} has no workspace.`);

  // Users: an e-mail owned by another company is never taken over.
  const emails = USERS.map((user) => seedEmailOf(user.key));
  const taken = await models.Users.countDocuments({
    email: { $in: emails },
    _company: { $ne: companyId },
  });
  if (taken) throw new Error('A seed e-mail belongs to another company.');
  const lastSignIn = {};
  dataset.signIns.forEach(({ user, createdAt }) => {
    if (!lastSignIn[user] || createdAt > lastSignIn[user]) {
      lastSignIn[user] = createdAt;
    }
  });
  await upsertAll(
    'users',
    models.Users.collection,
    USERS.map((user) => ({
      filter: { email: seedEmailOf(user.key) },
      set: {
        name: user.name,
        role: user.role,
        _company: companyId,
        isDeactivated: !!user.isDeactivated,
        lastActivity: lastSignIn[user.key] || new Date('2026-01-05T09:00:00Z'),
      },
      onInsert: {
        lang: 'en',
        localStorage: {},
        dailyTestInvocationCount: { date: null, count: 0 },
        createdAt: new Date('2026-01-05T09:00:00Z'),
        updatedAt: now,
      },
    }))
  );
  const userDocs = await models.Users.find({ email: { $in: emails } })
    .select('email')
    .lean();
  const userId = Object.fromEntries(
    userDocs.map(({ _id, email }) => [
      email.replace(/^seed-|@example\.com$/g, ''),
      _id,
    ])
  );
  const nameOf = Object.fromEntries(USERS.map((u) => [u.key, u.name]));

  await upsertAll(
    'templates',
    models.Templates.collection,
    TEMPLATES.map((template) => ({
      filter: { name: template.name },
      set: {
        _company: companyId,
        description: 'Demo template for the Activity page',
      },
      onInsert: {
        createdAt: new Date('2026-01-05T09:00:00Z'),
        updatedAt: now,
      },
    }))
  );
  const templateDocs = await models.Templates.find({
    _company: companyId,
    name: MARKED,
  })
    .select('name')
    .lean();
  const template = Object.fromEntries(
    TEMPLATES.map(({ key, name }) => [
      key,
      templateDocs.find((doc) => doc.name === name),
    ])
  );

  await upsertAll(
    'profiles',
    models.Profiles.collection,
    PROFILES.map((profile) => ({
      filter: { _company: companyId, name: profile.name },
      set: {
        type: profile.type,
        // Not a key: a profile needs one to be valid, this one opens nothing.
        apiKey: 'seed-placeholder',
      },
      onInsert: {
        createdAt: new Date('2026-01-05T09:00:00Z'),
        updatedAt: now,
      },
    }))
  );
  const profileDocs = await models.Profiles.find({
    _company: companyId,
    name: MARKED,
  })
    .select('name')
    .lean();
  const profile = Object.fromEntries(
    PROFILES.map(({ key, name }) => [
      key,
      profileDocs.find((doc) => doc.name === name),
    ])
  );

  // Folders: the roots first, then the subfolder under its parent.
  const folder = {};
  for (const definition of FOLDERS) {
    const parent = definition.parent && folder[definition.parent];
    const filter = parent
      ? { name: definition.name, _parentFolder: parent._id }
      : { name: definition.name, _workspace: workspace._id };
    // eslint-disable-next-line no-await-in-loop
    await upsertAll('folders', models.Folders.collection, [
      {
        filter,
        set: filter,
        onInsert: {
          createdAt: new Date('2026-01-05T09:00:00Z'),
          updatedAt: now,
        },
      },
    ]);
    // eslint-disable-next-line no-await-in-loop
    folder[definition.key] = await models.Folders.findOne(filter).lean();
  }

  await upsertAll(
    'emails',
    models.Mailings.collection,
    dataset.emails.map((email) => {
      const exported = (email.exports || []).map((entry) => ({
        profileId:
          entry.profile === GONE_PROFILE
            ? new models.Mailings.base.Types.ObjectId(GONE_PROFILE_ID)
            : profile[entry.profile]._id,
        campaignId: entry.campaign,
        // The date of an export is stored only for the exports made since it
        // was added: the older ones of the demo have none, as in real data.
        ...(new Date(email.createdAt) >= EXPORT_DATE_SINCE
          ? {
              exportedAt: new Date(
                new Date(email.createdAt).getTime() + 3 * 3600 * 1000
              ),
            }
          : {}),
      }));
      return {
        filter: { _company: companyId, name: email.name },
        set: {
          _user: userId[email.author],
          author: nameOf[email.author],
          _workspace: workspace._id,
          ...(email.folder ? { _parentFolder: folder[email.folder]._id } : {}),
          _wireframe: template[email.template]._id,
          wireframe: TEMPLATES.find((t) => t.key === email.template).name,
          espIds: exported,
          createdAt: email.createdAt,
          updatedAt: email.createdAt,
        },
        onInsert: { tags: [], headCss: '' },
      };
    })
  );

  await upsertAll(
    'blocks',
    models.PersonalizedBlocks.collection,
    dataset.blocks.map((block) => ({
      filter: { _group: companyId, name: block.name },
      set: {
        category: block.category,
        content: { type: 'seedBlock', title: block.name },
        _user: userId[block.author],
        _template: template[block.template]._id,
        createdAt: block.createdAt,
      },
      onInsert: {},
    }))
  );

  // The seed's own logs are rewritten as a whole: an earlier version of this
  // seed held successful calls (2xx), which the real log never has, and other
  // call names. Only the marked ones of the seed's users, or with no user.
  const previousLogs = await models.Logs.collection.deleteMany({
    query: MARKED,
    $or: [{ _user: { $in: Object.values(userId) } }, { _user: null }],
  });
  stats.logsRemoved = { deleted: previousLogs.deletedCount };

  await upsertAll(
    'logs',
    models.Logs.collection,
    dataset.logs.map((log) => ({
      filter: {
        _user: log.user ? userId[log.user] : null,
        query: log.query,
      },
      set: {
        // The company of the user, as createLog stores it; none without one.
        _company: log.user ? companyId : null,
        responseStatus: log.status,
        response: log.body,
        createdAt: log.createdAt,
        updatedAt: log.createdAt,
      },
      onInsert: {},
    }))
  );

  await upsertAll(
    'signInEvents',
    models.SignInEvents.collection,
    dataset.signIns.map((event) => ({
      filter: { _user: userId[event.user], createdAt: event.createdAt },
      set: { _company: companyId },
      onInsert: {},
    }))
  );

  // The comments hang on seeded emails, found by name now they exist.
  const mailingOf = Object.fromEntries(
    (
      await models.Mailings.collection
        .find(
          { _company: companyId, name: MARKED },
          { projection: { name: 1 } }
        )
        .toArray()
    ).map(({ _id, name }) => [name, _id])
  );
  await upsertAll(
    'comments',
    models.Comments.collection,
    dataset.comments
      .filter((comment) => mailingOf[comment.email])
      .map((comment) => ({
        filter: { _company: companyId, text: comment.text },
        set: {
          _mailing: mailingOf[comment.email],
          _author: userId[comment.author],
          authorName: nameOf[comment.author],
          decision: comment.decision,
          category: 'general',
          severity: 'info',
          resolved: false,
          isDeleted: false,
          createdAt: comment.createdAt,
          updatedAt: comment.createdAt,
        },
        onInsert: { mentions: [] },
      }))
  );

  return stats;
}

/**
 * Removes the seeded documents of the company, and only those.
 */
async function reset({ company, models }) {
  const companyId = company._id;
  const users = await models.Users.find({
    _company: companyId,
    email: SEED_EMAIL,
  })
    .select('_id')
    .lean();
  const userIds = users.map(({ _id }) => _id);
  const workspaces = await models.Workspaces.find({ _company: companyId })
    .select('_id')
    .lean();
  const roots = await models.Folders.find({
    _workspace: { $in: workspaces.map(({ _id }) => _id) },
    name: MARKED,
  })
    .select('_id')
    .lean();
  const rootIds = roots.map(({ _id }) => _id);

  const deleted = {};
  const run = async (name, collection, filter) => {
    deleted[name] = (await collection.deleteMany(filter)).deletedCount;
  };
  await run('emails', models.Mailings.collection, {
    _company: companyId,
    name: MARKED,
  });
  await run('blocks', models.PersonalizedBlocks.collection, {
    _group: companyId,
    name: MARKED,
  });
  await run('logs', models.Logs.collection, {
    $or: [{ _user: { $in: userIds } }, { _user: null }],
    query: MARKED,
  });
  await run('comments', models.Comments.collection, {
    _company: companyId,
    text: MARKED,
  });
  await run('signInEvents', models.SignInEvents.collection, {
    _user: { $in: userIds },
    _company: companyId,
  });
  await run('folders', models.Folders.collection, {
    $or: [{ _id: { $in: rootIds } }, { _parentFolder: { $in: rootIds } }],
    name: MARKED,
  });
  await run('profiles', models.Profiles.collection, {
    _company: companyId,
    name: MARKED,
  });
  await run('templates', models.Templates.collection, {
    _company: companyId,
    name: MARKED,
  });
  await run('users', models.Users.collection, {
    _id: { $in: userIds },
  });
  return deleted;
}

async function main(argv = process.argv.slice(2)) {
  const mongoose = require('mongoose');
  require('dotenv').config();
  const config = require(path.join(SERVER, 'node.config.js'));
  const { databaseHost } = require(path.join(__dirname, 'database-host.js'));
  assertSafeTarget({ nodeEnv: config.NODE_ENV, uri: config.database });

  await mongoose.connect(config.database, {
    useNewUrlParser: true,
    useUnifiedTopology: true,
  });
  try {
    const models = require(path.join(SERVER, 'common', 'models.common.js'));
    const companies = await models.Groups.find({ name: COMPANY_NAME })
      .select('name status')
      .lean();
    if (companies.length !== 1) {
      throw new Error(
        `Expected exactly one company named "${COMPANY_NAME}", found ${companies.length}.`
      );
    }
    const [company] = companies;
    // eslint-disable-next-line no-console
    console.log(
      `Database ${databaseHost(config.database)}, company "${company.name}" (${
        company._id
      }, status ${company.status}).`
    );
    const result = argv.includes('--reset')
      ? { deleted: await reset({ company, models }) }
      : { written: await seed({ company, models }) };
    // eslint-disable-next-line no-console
    console.log(JSON.stringify(result, null, 2));
    return 0;
  } catch (error) {
    // eslint-disable-next-line no-console
    console.error(error.message);
    return 1;
  } finally {
    await mongoose.disconnect();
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

module.exports = {
  assertSafeTarget,
  buildDataset,
  PROFILES,
  GONE_PROFILE,
  SEED_EMAIL,
  MARKED,
};
