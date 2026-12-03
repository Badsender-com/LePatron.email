'use strict';

/**
 * The first month of data of a company, and the periods that reach back past
 * 24 months (epic #1642, ADR 0030): "since the start". Real MongoDB
 * (tests/helpers/activity-database.js). The instants are chosen on purpose:
 * the oldest one is still June in UTC and already July in Paris.
 */

const {
  describeOnMongo,
  connect,
  buildIndexes,
  disconnect,
} = require('../../helpers/activity-database.js');

// Each file drops its database and builds every index of the schemas before
// it seeds: under the parallel load of the whole suite that exceeds Jest's
// default 5 s for a hook, as for the other MongoDB files.
jest.setTimeout(30000);

const NOW = new Date('2026-04-15T12:00:00Z');
let mongoose;
let service;
let queries;
const ids = {};

const stagesOf = (plan) => {
  if (!plan) return [];
  const inner = [plan.inputStage, plan.queryPlan, ...(plan.inputStages || [])];
  return [plan.stage, ...inner.flatMap(stagesOf)].filter(Boolean);
};

describeOnMongo('the first month of data of a company', () => {
  beforeAll(async () => {
    mongoose = await connect();
    require('../../../packages/server/common/models.common.js');
    await Promise.all(Object.values(mongoose.models).map(buildIndexes));
    service = require('../../../packages/server/activity/activity.service.js');
    queries = require('../../../packages/server/activity/activity.queries.js');
    const { ObjectId } = mongoose.Types;
    ['emailsOnly', 'commentFirst', 'blockFirst', 'none', 'old'].forEach(
      (key) => {
        ids[key] = new ObjectId();
      }
    );
    const db = mongoose.connection.db;
    const user = () => new ObjectId();
    await db.collection('creations').insertMany([
      {
        _company: ids.emailsOnly,
        _user: user(),
        createdAt: new Date('2025-02-10T10:00:00Z'),
      },
      {
        _company: ids.emailsOnly,
        _user: user(),
        createdAt: new Date('2026-03-10T10:00:00Z'),
      },
      {
        _company: ids.commentFirst,
        _user: user(),
        createdAt: new Date('2025-09-10T10:00:00Z'),
      },
      {
        _company: ids.blockFirst,
        _user: user(),
        createdAt: new Date('2026-01-10T10:00:00Z'),
      },
      {
        _company: ids.old,
        _user: user(),
        createdAt: new Date('2016-01-04T10:00:00Z'),
      },
    ]);
    await db.collection('comments').insertOne({
      _company: ids.commentFirst,
      _author: user(),
      createdAt: new Date('2025-06-30T22:30:00Z'),
      isDeleted: false,
    });
    await db.collection('personalizedblocks').insertOne({
      _group: ids.blockFirst,
      _user: user(),
      createdAt: new Date('2025-11-03T10:00:00Z'),
    });
  });

  afterAll(() => disconnect(mongoose));

  const summaryOf = (company, extra = {}) =>
    service.getCompanySummary({
      companyId: String(company),
      from: '2026-03',
      to: '2026-04',
      now: NOW,
      ...extra,
    });

  it('is the month of the oldest email', async () => {
    expect((await summaryOf(ids.emailsOnly)).firstMonth).toBe('2025-02');
  });

  it('is the oldest of the emails, the custom blocks and the comments, in Paris months', async () => {
    // 22:30 UTC on 30 June is 00:30 on 1 July in Paris.
    expect((await summaryOf(ids.commentFirst)).firstMonth).toBe('2025-07');
    expect((await summaryOf(ids.blockFirst)).firstMonth).toBe('2025-11');
  });

  it('is null for a company with nothing yet', async () => {
    expect((await summaryOf(ids.none)).firstMonth).toBeNull();
  });

  it('does not depend on the period nor on the template filter', async () => {
    expect(
      (await summaryOf(ids.emailsOnly, { from: '2026-04', to: '2026-04' }))
        .firstMonth
    ).toBe('2025-02');
  });

  it('reads the first date from an index, with no document fetched', async () => {
    const reads = queries.firstActivity(String(ids.commentFirst));
    expect(reads).toHaveLength(3);
    for (const { model, filter } of reads) {
      const [explained] = [].concat(
        await model
          .find(filter)
          .sort({ createdAt: 1 })
          .limit(1)
          .select({ createdAt: 1, _id: 0 })
          .explain('queryPlanner')
      );
      const stages = stagesOf(explained.queryPlanner.winningPlan);
      expect(stages).toContain('IXSCAN');
      expect(stages).not.toContain('COLLSCAN');
      expect(stages).not.toContain('FETCH');
      expect(stages).not.toContain('SORT');
    }
  });

  it('reads a company that started in 2016 over its whole history', async () => {
    const summary = await summaryOf(ids.old, {
      from: '2016-01',
      to: '2026-04',
    });
    expect(summary.firstMonth).toBe('2016-01');
    expect(summary.months).toHaveLength(124);
    expect(summary.months[0]).toMatchObject({ month: '2016-01', emails: 1 });
  });

  it('refuses a period beyond the safety limit, an inverted one and one in the future', async () => {
    await expect(
      summaryOf(ids.old, { from: '2006-04', to: '2026-04' })
    ).rejects.toMatchObject({
      status: 400,
      message: 'ACTIVITY_PERIOD_TOO_LONG',
    });
    await expect(
      summaryOf(ids.old, { from: '2026-04', to: '2026-01' })
    ).rejects.toMatchObject({ status: 400 });
    await expect(
      summaryOf(ids.old, { from: '2026-04', to: '2026-05' })
    ).rejects.toMatchObject({
      status: 400,
      message: 'ACTIVITY_PERIOD_IN_THE_FUTURE',
    });
  });
});
