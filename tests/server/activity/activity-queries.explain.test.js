'use strict';

/**
 * The query plans of the Activity module (epic #1642, ADR 0030): every new
 * query ships with its index, and `explain` shows no collection scan. Run on
 * a seeded volume, on a real MongoDB (tests/helpers/activity-database.js).
 *
 * The queries are read from the module, not rewritten here: it exports, for
 * each, the collection model and the filter or pipeline it runs
 * (`activity.queries.js`: `{ model, filter, sort }` or `{ model, pipeline }`).
 */

const {
  describeOnMongo, // eslint-disable-line no-unused-vars
  connect,
  disconnect,
} = require('../../helpers/activity-database.js');
const fixture = require('../../helpers/activity-fixtures.js');

let mongoose;
let queries;

// Every stage of the winning plan, whatever the nesting.
function stagesOf(plan) {
  if (!plan) return [];
  const inner = [plan.inputStage, plan.queryPlan, ...(plan.inputStages || [])];
  return [plan.stage, ...inner.flatMap(stagesOf)].filter(Boolean);
}

async function explainOf({ model, filter, sort, pipeline }) {
  if (pipeline) {
    const result = await model.aggregate(pipeline).explain('queryPlanner');
    const plans = result.stages
      ? result.stages
          .map((stage) => stage.$cursor?.queryPlanner?.winningPlan)
          .filter(Boolean)
      : [result.queryPlanner.winningPlan];
    return plans.flatMap(stagesOf);
  }
  const query = model.find(filter);
  if (sort) query.sort(sort);
  const result = await query.explain('queryPlanner');
  return stagesOf(result.queryPlanner.winningPlan);
}

// A volume where an index matters: 20 000 mailings over 24 months and 40
// companies, so that a scan is visibly not a lookup.
async function seedVolume() {
  const db = mongoose.connection.db;
  const ObjectId = mongoose.Types.ObjectId;
  const companies = Array.from({ length: 40 }, () => new ObjectId());
  const day = 24 * 60 * 60 * 1000;
  const start = Date.UTC(2024, 4, 1);
  const docs = (n, make) => Array.from({ length: n }, (_, i) => make(i));
  const at = (i) => new Date(start + (i % 730) * day);
  await db.collection('mailings').insertMany(
    docs(20000, (i) => ({
      _company: companies[i % 40],
      _user: new ObjectId(),
      createdAt: at(i),
    }))
  );
  await db
    .collection('templates')
    .insertMany(
      docs(2000, (i) => ({ _company: companies[i % 40], createdAt: at(i) }))
    );
  await db.collection('personalizedblocks').insertMany(
    docs(4000, (i) => ({
      _group: companies[i % 40],
      _template: new ObjectId(),
      createdAt: at(i),
    }))
  );
  await db.collection('signinevents').insertMany(
    docs(20000, (i) => ({
      _user: new ObjectId(),
      _company: companies[i % 40],
      createdAt: at(i),
    }))
  );
  await db
    .collection('logs')
    .insertMany(
      docs(10000, (i) => ({ _user: new ObjectId(), createdAt: at(i) }))
    );
  return companies[0];
}

describe.skip('the query plans of the Activity module', () => {
  let company;

  beforeAll(async () => {
    mongoose = await connect();
    require('../../../packages/server/common/models.common.js');
    company = await seedVolume();
    await mongoose.syncIndexes?.();
    await Promise.all(
      Object.values(mongoose.models).map((model) => model.syncIndexes())
    );
    queries = require('../../../packages/server/activity/activity.queries.js');
    expect(fixture.COMPANY_A).toBeDefined();
  });

  afterAll(() => disconnect(mongoose));

  const from = new Date('2025-05-01T00:00:00Z');
  const to = new Date('2026-05-01T00:00:00Z');

  // Turned on by #1646 (emails and templates), #1647 (custom blocks, sign-ins),
  // #1648, #1649 and #1650 (the lists)
  it.each([
    [
      'the emails series (#1646)',
      () => queries.emailsSeries(company, from, to),
    ],
    [
      'the templates series (#1646)',
      () => queries.templatesSeries(company, from, to),
    ],
    [
      'the custom blocks series (#1647)',
      () => queries.customBlocksSeries(company, from, to),
    ],
    [
      'the active users series (#1647)',
      () => queries.activeUsersSeries(company, from, to),
    ],
    [
      'a page of emails (#1648)',
      () => queries.emailsPage(company, '2026-03', null, 25),
    ],
    [
      'a page of custom blocks (#1649)',
      () => queries.customBlocksPage(company, null, null, 25),
    ],
    [
      'a page of ESP exports (#1649)',
      () => queries.espExportsPage(company, null, 25),
    ],
    ['a page of logs (#1650)', () => queries.logsPage([company], null, 25)],
  ])(
    '%s uses an index and never scans the collection',
    async (_name, build) => {
      const stages = await explainOf(build());
      expect(stages).not.toContain('COLLSCAN');
      expect(stages).toContain('IXSCAN');
    }
  );

  it('matches the company first, then the date, on the emails (#1646)', async () => {
    const { pipeline } = queries.emailsSeries(company, from, to);
    expect(Object.keys(pipeline[0].$match)).toEqual(['_company', 'createdAt']);
  });

  it('uses $year and $month with the timezone option, never $dateTrunc (#1646)', () => {
    const text = JSON.stringify(
      [
        queries.emailsSeries(company, from, to),
        queries.templatesSeries(company, from, to),
        queries.customBlocksSeries(company, from, to),
        queries.activeUsersSeries(company, from, to),
      ].map((query) => query.pipeline)
    );
    expect(text).not.toContain('$dateTrunc');
    expect(text).toContain('"timezone":"Europe/Paris"');
  });

  describe('the indexes the schemas declare (ADR 0030, Consequences)', () => {
    const declared = (model) =>
      model.schema.indexes().map(([spec]) => JSON.stringify(spec));

    it('has { _company, createdAt } on templates (#1646)', () => {
      const {
        Templates,
      } = require('../../../packages/server/common/models.common.js');
      expect(declared(Templates)).toContain(
        JSON.stringify({ _company: 1, createdAt: 1 })
      );
    });

    it('has { _group, createdAt, _template } on personalized blocks (#1647)', () => {
      const {
        PersonalizedBlocks,
      } = require('../../../packages/server/common/models.common.js');
      expect(declared(PersonalizedBlocks)).toContain(
        JSON.stringify({ _group: 1, createdAt: 1, _template: 1 })
      );
    });

    it('has { _user, createdAt } on logs (#1650)', () => {
      const {
        Logs,
      } = require('../../../packages/server/common/models.common.js');
      expect(declared(Logs)).toContain(
        JSON.stringify({ _user: 1, createdAt: 1 })
      );
    });
  });

  it('answers a Company view over 12 months well under the 800 ms target (#1646, measured, not a benchmark)', async () => {
    const started = Date.now();
    await Promise.all(
      [
        queries.emailsSeries(company, from, to),
        queries.templatesSeries(company, from, to),
      ].map(({ model, pipeline }) => model.aggregate(pipeline))
    );
    expect(Date.now() - started).toBeLessThan(800);
  });
});
