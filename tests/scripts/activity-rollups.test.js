'use strict';

/**
 * The rollup scripts of the Activity page (epic #1642, ADR 0030): one small
 * document per company, metric and month, recomputed by an idempotent script
 * (last two months, upserts), plus a backfill of the past (the emails, the
 * custom blocks and the active users, not the templates).
 *
 * Real MongoDB on the shared fixture (tests/helpers/activity-database.js).
 *
 * Interfaces:
 *   scripts/activity-rollups.js          recomputeRollups({ now }) -> { computedAt }
 *   scripts/activity-rollups-backfill.js backfillRollups({ from, to })
 *   packages/server/activity/rollup.schema.js the model: { _company, metric, month, value, computedAt }
 */

const {
  describeOnMongo,
  connect,
  seedFixture,
  disconnect,
} = require('../helpers/activity-database.js');
const fixture = require('../helpers/activity-fixtures.js');

// Each file drops its database and builds every index of the schemas before
// it seeds: under the parallel load of the whole suite that exceeds Jest's
// default 5 s for a hook, as for the other MongoDB files.
jest.setTimeout(30000);

const NOW = new Date('2026-04-15T12:00:00Z');
let mongoose;
let Rollups;
let recomputeRollups;
let backfillRollups;

const valueOf = async (company, metric, month) => {
  const doc = await Rollups.findOne({ _company: company, metric, month });
  return doc ? doc.value : undefined;
};

const snapshot = async () =>
  (await Rollups.find({}).lean())
    // eslint-disable-next-line no-unused-vars
    .map(({ _id, computedAt, ...rest }) => JSON.stringify(rest))
    .sort();

// Turned on by #1651 (rollups: script, nightly run, backfill and refresh route)
describeOnMongo('the nightly rollup script', () => {
  beforeEach(async () => {
    mongoose = await connect();
    await seedFixture(mongoose, fixture);
    ({ Rollups } = require('../../packages/server/common/models.common.js'));
    ({ recomputeRollups } = require('../../scripts/activity-rollups.js'));
  });

  afterEach(() => disconnect(mongoose));

  it('stores, for each company, metric and month, what the live aggregation counts', async () => {
    await recomputeRollups({ now: NOW });
    // The last two months are March and April.
    expect(await valueOf(fixture.COMPANY_A, 'emails', '2026-03')).toBe(
      fixture.EXPECTED_A.emails['2026-03']
    );
    expect(await valueOf(fixture.COMPANY_A, 'emails', '2026-04')).toBe(
      fixture.EXPECTED_A.emails['2026-04']
    );
    // Templates are a total available now, no period (ADR 0030): one value
    // per company, stored on the month the script ran, none on the others.
    expect(await valueOf(fixture.COMPANY_A, 'templates', '2026-04')).toBe(
      fixture.EXPECTED_A.templatesAvailable
    );
    expect(await valueOf(fixture.COMPANY_A, 'templates', '2026-03')).toBe(
      undefined
    );
    expect(await valueOf(fixture.COMPANY_B, 'templates', '2026-04')).toBe(
      fixture.EXPECTED_B.templatesAvailable
    );
    expect(await valueOf(fixture.COMPANY_A, 'customBlocks', '2026-03')).toBe(
      fixture.EXPECTED_A.customBlocks['2026-03']
    );
    expect(await valueOf(fixture.COMPANY_A, 'activeUsers', '2026-03')).toBe(
      fixture.EXPECTED_A.activeUsers['2026-03']
    );
    expect(await valueOf(fixture.COMPANY_B, 'emails', '2026-03')).toBe(
      fixture.EXPECTED_B.emails['2026-03']
    );
  });

  it('equals the live series of the Company view, month by month', async () => {
    const {
      getCompanySummary,
    } = require('../../packages/server/activity/activity.service.js');
    await recomputeRollups({ now: NOW });
    const live = await getCompanySummary({
      companyId: fixture.COMPANY_A,
      from: '2026-03',
      to: '2026-04',
      now: NOW,
    });
    for (const row of live.months) {
      for (const metric of ['emails', 'customBlocks', 'activeUsers']) {
        expect(await valueOf(fixture.COMPANY_A, metric, row.month)).toBe(
          row[metric]
        );
      }
    }
    expect(await valueOf(fixture.COMPANY_A, 'templates', '2026-04')).toBe(
      live.templatesAvailable
    );
  });

  it('changes nothing when it runs twice', async () => {
    await recomputeRollups({ now: NOW });
    const first = await snapshot();
    await recomputeRollups({ now: NOW });
    expect(await snapshot()).toEqual(first);
    expect(await Rollups.countDocuments()).toBe(first.length);
  });

  it('corrects a figure that moved since the last run, without a duplicate', async () => {
    await recomputeRollups({ now: NOW });
    await mongoose.connection.db.collection('creations').insertOne({
      _company: new mongoose.Types.ObjectId(fixture.COMPANY_A),
      createdAt: new Date('2026-04-10T10:00:00Z'),
    });
    await recomputeRollups({ now: NOW });
    expect(await valueOf(fixture.COMPANY_A, 'emails', '2026-04')).toBe(
      fixture.EXPECTED_A.emails['2026-04'] + 1
    );
    expect(
      await Rollups.countDocuments({
        _company: fixture.COMPANY_A,
        metric: 'emails',
        month: '2026-04',
      })
    ).toBe(1);
  });

  it('leaves the months before the last two untouched', async () => {
    await Rollups.create({
      _company: fixture.COMPANY_A,
      metric: 'emails',
      month: '2026-01',
      value: 999,
      computedAt: new Date('2026-02-01T00:00:00Z'),
    });
    await recomputeRollups({ now: NOW });
    expect(await valueOf(fixture.COMPANY_A, 'emails', '2026-01')).toBe(999);
  });

  it('answers when the rollups were computed, and stamps every document with it', async () => {
    const { computedAt } = await recomputeRollups({ now: NOW });
    expect(computedAt).toBeInstanceOf(Date);
    const docs = await Rollups.find({}).lean();
    expect(docs.every((doc) => +doc.computedAt === +computedAt)).toBe(true);
  });

  it('ignores the mailings without a company', async () => {
    await recomputeRollups({ now: NOW });
    const total = (
      await Rollups.find({ metric: 'emails', month: '2026-03' }).lean()
    ).reduce((sum, doc) => sum + doc.value, 0);
    // m3 (A), m2 (A, Paris March), m6 (B): the orphan m7 is not counted.
    expect(total).toBe(3);
  });

  it('computes every company when there are more than one batch of them', async () => {
    // Companies are computed a few at a time: nine more companies, an email
    // each in April, span several batches.
    const extra = Array.from(
      { length: 9 },
      () => new mongoose.Types.ObjectId()
    );
    await mongoose.connection.db.collection('creations').insertMany(
      extra.map((company) => ({
        _company: company,
        createdAt: new Date('2026-04-10T10:00:00Z'),
      }))
    );
    await recomputeRollups({ now: NOW });
    for (const company of extra) {
      expect(await valueOf(String(company), 'emails', '2026-04')).toBe(1);
    }
    expect(await valueOf(fixture.COMPANY_A, 'emails', '2026-04')).toBe(
      fixture.EXPECTED_A.emails['2026-04']
    );
  });

  it('is a script the hosting platform can run: it exits 0 on success', async () => {
    const { main } = require('../../scripts/activity-rollups.js');
    await expect(main({ argv: [], now: NOW })).resolves.toBe(0);
  });
});

// Turned on by #1651
describeOnMongo('the backfill script', () => {
  beforeEach(async () => {
    mongoose = await connect();
    await seedFixture(mongoose, fixture);
    ({ Rollups } = require('../../packages/server/common/models.common.js'));
    ({
      backfillRollups,
    } = require('../../scripts/activity-rollups-backfill.js'));
  });

  afterEach(() => disconnect(mongoose));

  it('builds the rollups of the past, month by month', async () => {
    await backfillRollups({ from: '2026-01', to: '2026-04' });
    expect(await valueOf(fixture.COMPANY_A, 'emails', '2026-01')).toBe(
      fixture.EXPECTED_A.emails['2026-01']
    );
    expect(await valueOf(fixture.COMPANY_A, 'customBlocks', '2026-03')).toBe(
      fixture.EXPECTED_A.customBlocks['2026-03']
    );
  });

  it('builds no templates rollup either: they are a total of now, with no past', async () => {
    await backfillRollups({ from: '2026-01', to: '2026-04' });
    expect(await Rollups.countDocuments({ metric: 'templates' })).toBe(0);
  });

  it('builds the active users of the past too: contributions give a history before the sign-in events', async () => {
    await backfillRollups({ from: '2026-01', to: '2026-04' });
    // January and February hold no sign-in event: an email, a comment.
    expect(await valueOf(fixture.COMPANY_A, 'activeUsers', '2026-01')).toBe(
      fixture.EXPECTED_A.activeUsers['2026-01']
    );
    expect(await valueOf(fixture.COMPANY_A, 'activeUsers', '2026-02')).toBe(
      fixture.EXPECTED_A.activeUsers['2026-02']
    );
    expect(await valueOf(fixture.COMPANY_A, 'activeUsers', '2026-04')).toBe(
      fixture.EXPECTED_A.activeUsers['2026-04']
    );
  });

  it('changes nothing when it runs twice', async () => {
    await backfillRollups({ from: '2026-01', to: '2026-04' });
    const first = await snapshot();
    await backfillRollups({ from: '2026-01', to: '2026-04' });
    expect(await snapshot()).toEqual(first);
  });

  it('backfills a range of more than 24 months', async () => {
    const { months } = await backfillRollups({
      from: '2020-01',
      to: '2026-04',
    });
    expect(months).toHaveLength(76);
    expect(await valueOf(fixture.COMPANY_A, 'emails', '2020-01')).toBe(0);
    expect(await valueOf(fixture.COMPANY_A, 'emails', '2026-01')).toBe(
      fixture.EXPECTED_A.emails['2026-01']
    );
  });

  it('refuses a range beyond the safety limit', async () => {
    await expect(
      backfillRollups({ from: '2006-04', to: '2026-04' })
    ).rejects.toThrow(/at most 240 months/);
  });

  it('starts, with no --from, at the first month that holds data', async () => {
    const { main } = require('../../scripts/activity-rollups-backfill.js');
    await expect(main({ argv: [], now: NOW })).resolves.toBe(0);
    const months = await Rollups.distinct('month', { metric: 'emails' });
    expect(months.sort()).toEqual(['2026-01', '2026-02', '2026-03', '2026-04']);
  });

  it('refuses a range that ends before it starts', async () => {
    await expect(
      backfillRollups({ from: '2026-04', to: '2026-01' })
    ).rejects.toThrow();
  });

  it('refuses a range that reaches into the future, or that is not made of months', async () => {
    await expect(
      backfillRollups({ from: '2026-01', to: '2999-01' })
    ).rejects.toThrow(/future/);
    await expect(
      backfillRollups({ from: '2026-1', to: '2026-04' })
    ).rejects.toThrow(/format/);
  });
});

// Turned on by #1646 (company view tracer ships the read-only check)
describeOnMongo('the check of the mailings without a company', () => {
  beforeEach(async () => {
    mongoose = await connect();
    await seedFixture(mongoose, fixture);
  });

  afterEach(() => disconnect(mongoose));

  it('reports the ratio of mailings without a company, and changes nothing', async () => {
    const {
      mailingsWithoutCompany,
    } = require('../../scripts/check-mailings-without-company.js');
    const before = await mongoose.connection.db
      .collection('creations')
      .countDocuments();

    // m7 of the fixture is the only one: 1 of 7.
    expect(await mailingsWithoutCompany()).toEqual({
      total: 7,
      withoutCompany: 1,
      ratio: 1 / 7,
    });
    expect(
      await mongoose.connection.db.collection('creations').countDocuments()
    ).toBe(before);
  });
});
