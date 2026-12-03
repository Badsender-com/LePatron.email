'use strict';

/**
 * The Platform view through the service, on a real MongoDB (epic #1642,
 * ADR 0030, ticket #1652): the figures come from the rollups, never from the
 * live collections. Runs only with ACTIVITY_TEST_MONGO_URI set
 * (tests/helpers/activity-database.js).
 *
 * Expected figures are written by hand next to the rollups they come from.
 */

const {
  describeOnMongo,
  connect,
  buildIndexes,
  disconnect,
} = require('../../helpers/activity-database.js');

const NOW = new Date('2026-04-15T12:00:00Z');
const RUN = new Date('2026-04-15T03:00:00Z');
const OLDER_RUN = new Date('2026-04-14T03:00:00Z');

let mongoose;
let service;
let ids;

const idOf = (suffix) => `507f1f77bcf86cd7994391${suffix}`;
const ALPHA = idOf('01');
const BRAVO = idOf('02');
const CLOSED = idOf('03');

function rollup(company, metric, month, value, computedAt = RUN) {
  return {
    _company: new mongoose.Types.ObjectId(company),
    metric,
    month,
    value,
    computedAt,
  };
}

describeOnMongo('the Platform view', () => {
  beforeAll(async () => {
    mongoose = await connect();
    const models = require('../../../packages/server/common/models.common.js');
    await Promise.all(Object.values(mongoose.models).map(buildIndexes));
    await models.Groups.collection.insertMany([
      {
        _id: new mongoose.Types.ObjectId(ALPHA),
        name: 'Alpha',
        status: 'active',
      },
      {
        _id: new mongoose.Types.ObjectId(BRAVO),
        name: 'Bravo',
        status: 'demo',
      },
      {
        _id: new mongoose.Types.ObjectId(CLOSED),
        name: 'Closed',
        status: 'inactive',
      },
    ]);
    await models.Rollups.collection.insertMany([
      rollup(ALPHA, 'emails', '2026-02', 3),
      rollup(ALPHA, 'emails', '2026-03', 5),
      rollup(ALPHA, 'emails', '2026-04', 2, OLDER_RUN),
      rollup(ALPHA, 'customBlocks', '2026-03', 1),
      rollup(ALPHA, 'activeUsers', '2026-03', 4),
      rollup(ALPHA, 'activeUsers', '2026-04', 2),
      rollup(ALPHA, 'templates', '2026-04', 7),
      rollup(BRAVO, 'emails', '2026-04', 1),
      rollup(BRAVO, 'templates', '2026-04', 2),
      rollup(CLOSED, 'emails', '2026-03', 40),
      // Before the period of three months.
      rollup(ALPHA, 'emails', '2025-12', 99),
    ]);
    const users = [
      ['Oldest', undefined, false],
      ['Middle', 'company_admin', true],
      ['Newest', 'writer', false],
    ].map(([name, role, isDeactivated], i) => ({
      _id: new mongoose.Types.ObjectId(Math.floor(Date.now() / 1000) + i * 10),
      name,
      role,
      email: `${name}@example.test`,
      isDeactivated,
      _company: new mongoose.Types.ObjectId(ALPHA),
      lastActivity: new Date('2026-03-09T08:00:00Z'),
    }));
    ids = users.map(({ _id }) => String(_id));
    await models.Users.collection.insertMany(users);
    service = require('../../../packages/server/activity/activity.platform.service.js');
  }, 60000);

  afterAll(() => disconnect(mongoose));

  const summary = (params) =>
    service.getPlatformSummary({
      from: '2026-02',
      to: '2026-04',
      now: NOW,
      ...params,
    });
  const rowOf = (result, id) => result.companies.find((row) => row.id === id);

  it('sums the emails and the custom blocks of the period, and keeps the last active users and templates', async () => {
    const result = await summary({});
    expect(result.months).toEqual(['2026-02', '2026-03', '2026-04']);
    expect(rowOf(result, ALPHA)).toMatchObject({
      name: 'Alpha',
      emails: 10, // 3 + 5 + 2, not the 99 of December
      customBlocks: 1,
      activeUsers: 2, // April, not 4 + 2
      templates: 7,
    });
  });

  it('shows the templates available now for a period that does not include the month they were stored on', async () => {
    const result = await summary({ from: '2026-02', to: '2026-03' });
    expect(rowOf(result, ALPHA).templates).toBe(7);
  });

  it('hides the closed companies by default, and shows them on demand', async () => {
    const byDefault = await summary({});
    expect(byDefault.companies.map((row) => row.name)).toEqual(['Alpha']);
    const withDemo = await summary({ statuses: ['active', 'demo'] });
    expect(withDemo.companies.map((row) => row.name)).toEqual([
      'Alpha',
      'Bravo',
    ]);
    const closed = await summary({ statuses: ['inactive'] });
    expect(closed.companies.map((row) => row.name)).toEqual(['Closed']);
    expect(rowOf(closed, CLOSED).emails).toBe(40);
    const all = await summary({
      statuses: ['active', 'demo', 'inactive'],
    });
    expect(all.companies).toHaveLength(3);
    // An empty selection is the default, not every company.
    expect(
      (await summary({ statuses: [] })).companies.map((r) => r.name)
    ).toEqual(['Alpha']);
  });

  it('narrows to the companies named, and offers every company of the status as an option', async () => {
    const result = await summary({
      companyIds: [BRAVO],
      statuses: ['active', 'demo'],
    });
    expect(result.companies.map((row) => row.name)).toEqual(['Bravo']);
    expect(result.companyOptions.map((option) => option.name)).toEqual([
      'Alpha',
      'Bravo',
    ]);
    expect(result.totals.emails).toBe(1);
  });

  it('says when the rollups it read were computed: the most recent run', async () => {
    expect((await summary({})).computedAt).toEqual(RUN);
  });

  it('says whether the rollups reach back to the first month asked', async () => {
    // Three months: the oldest, February, has a rollup.
    const covered = await summary({});
    expect(covered.historyComplete).toBe(true);
    // Six months start in November 2025: the oldest rollup is December's.
    const short = await summary({ from: '2025-11', to: '2026-04' });
    expect(short.historyFrom).toBe('2025-12');
    expect(short.historyComplete).toBe(false);
  });

  it('gives the oldest month with a rollup, whatever the period asked', async () => {
    expect((await summary({})).firstMonth).toBe('2025-12');
    expect((await summary({ from: '2026-04', to: '2026-04' })).firstMonth).toBe(
      '2025-12'
    );
  });

  it('refuses a company id that is not a string id and a status it does not know', async () => {
    await expect(summary({ companyIds: [{ $ne: 'x' }] })).rejects.toMatchObject(
      {
        status: 400,
      }
    );
    await expect(summary({ statuses: ['everything'] })).rejects.toMatchObject({
      status: 400,
    });
  });

  it('lists the users of a company newest first, by cursor, with the role and the deactivation', async () => {
    const first = await service.listCompanyUsers({
      companyId: ALPHA,
      limit: 2,
    });
    expect(first.items.map((user) => user.name)).toEqual(['Newest', 'Middle']);
    expect(first.items[1]).toEqual({
      id: ids[1],
      name: 'Middle',
      role: 'company_admin',
      lastActivity: new Date('2026-03-09T08:00:00Z'),
      isDeactivated: true,
    });
    const second = await service.listCompanyUsers({
      companyId: ALPHA,
      limit: 2,
      cursor: first.nextCursor,
    });
    expect(second.items.map((user) => user.name)).toEqual(['Oldest']);
    // A user stored with no role is a regular user.
    expect(second.items[0].role).toBe('regular_user');
    expect(second.nextCursor).toBeNull();
  });
});
