'use strict';

/**
 * The query plans of the Platform view (epic #1642, ADR 0030, ticket #1652):
 * no collection scan on the rollups, the companies and the users, on a seeded
 * volume (500 companies, 24 months of four metrics: 48 000 rollups; one
 * company with 500 users). Real MongoDB (tests/helpers/activity-database.js).
 */

const {
  describeOnMongo,
  connect,
  buildIndexes,
  disconnect,
} = require('../../helpers/activity-database.js');

let mongoose;
let queries;

function stagesOf(plan) {
  if (!plan) return [];
  const inner = [plan.inputStage, plan.queryPlan, ...(plan.inputStages || [])];
  return [plan.stage, ...inner.flatMap(stagesOf)].filter(Boolean);
}

async function stagesOfQuery({ model, filter, sort }) {
  const query = model.find(filter);
  if (sort) query.sort(sort);
  const [result] = [].concat(await query.explain('queryPlanner'));
  return stagesOf(result.queryPlanner.winningPlan);
}

describeOnMongo('the query plans of the Platform view (#1652)', () => {
  let someCompanies;
  let bigCompany;

  beforeAll(async () => {
    mongoose = await connect();
    const models = require('../../../packages/server/common/models.common.js');
    const { ObjectId } = mongoose.Types;
    const companies = Array.from({ length: 500 }, (_, i) => ({
      _id: new ObjectId(),
      name: `Company ${i}`,
      status: i % 5 === 0 ? 'inactive' : i % 7 === 0 ? 'demo' : 'active',
    }));
    await models.Groups.collection.insertMany(companies);
    const months = Array.from({ length: 24 }, (_, i) => {
      const index = 2024 * 12 + 4 + i;
      return `${Math.floor(index / 12)}-${String((index % 12) + 1).padStart(
        2,
        '0'
      )}`;
    });
    const computedAt = new Date();
    const rollups = [];
    for (const { _id } of companies) {
      for (const metric of [
        'emails',
        'templates',
        'customBlocks',
        'activeUsers',
      ]) {
        for (const month of months) {
          rollups.push({ _company: _id, metric, month, value: 3, computedAt });
        }
      }
    }
    await models.Rollups.collection.insertMany(rollups);
    bigCompany = companies[1]._id;
    await models.Users.collection.insertMany(
      Array.from({ length: 500 }, (_, i) => ({
        _company: bigCompany,
        email: `big-${i}@example.test`,
      }))
    );
    await Promise.all(Object.values(mongoose.models).map(buildIndexes));
    queries = require('../../../packages/server/activity/activity.queries.js');
    someCompanies = companies.slice(0, 20).map(({ _id }) => String(_id));
  }, 120000);

  afterAll(() => disconnect(mongoose));

  const noScan = async (query) => {
    const stages = await stagesOfQuery(query);
    expect(stages).not.toContain('COLLSCAN');
    expect(stages).toContain('IXSCAN');
  };

  it.each([
    [['active']],
    [['active', 'demo']],
    [['inactive']],
    [['active', 'demo', 'inactive']],
  ])('lists the companies of the statuses %j through an index', (statuses) =>
    noScan(queries.platformCompanies(statuses))
  );

  it('reads the rollups of a period, every company, through the month and metric index', () =>
    noScan(queries.platformRollups({ from: '2025-05', to: '2026-04' })));

  it('reads the rollups of some companies through an index', () =>
    noScan(
      queries.platformRollups({
        from: '2025-05',
        to: '2026-04',
        companyIds: someCompanies,
      })
    ));

  it('reads the templates totals of some companies through an index', () =>
    noScan(queries.platformTemplates({ companyIds: someCompanies })));

  it('reads a page of the users of a company through the company index', () =>
    noScan(queries.companyUsersPage(bigCompany, null, 26)));

  it('reads the next page of users after a cursor through the company index', () =>
    noScan(
      queries.companyUsersPage(
        bigCompany,
        { id: String(new mongoose.Types.ObjectId()) },
        26
      )
    ));
});
