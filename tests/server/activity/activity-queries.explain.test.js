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
  describeOnMongo,
  connect,
  buildIndexes,
  disconnect,
} = require('../../helpers/activity-database.js');
const fixture = require('../../helpers/activity-fixtures.js');

let mongoose;
let queries;
const { ObjectId } = require('mongoose').Types;

// Every stage of the winning plan, whatever the nesting.
function stagesOf(plan) {
  if (!plan) return [];
  const inner = [plan.inputStage, plan.queryPlan, ...(plan.inputStages || [])];
  return [plan.stage, ...inner.flatMap(stagesOf)].filter(Boolean);
}

// The names of the indexes the winning plan reads.
function indexNamesOf(plan) {
  if (!plan) return [];
  const inner = [plan.inputStage, plan.queryPlan, ...(plan.inputStages || [])];
  return [plan.indexName, ...inner.flatMap(indexNamesOf)].filter(Boolean);
}

async function winningPlansOf({ model, filter, sort, pipeline }) {
  if (pipeline) {
    const result = await model.aggregate(pipeline).explain('queryPlanner');
    return result.stages
      ? result.stages
          .map((stage) => stage.$cursor?.queryPlanner?.winningPlan)
          .filter(Boolean)
      : [result.queryPlanner.winningPlan];
  }
  const query = model.find(filter);
  if (sort) query.sort(sort);
  // Mongoose answers a `find` explain with an array of one result.
  const [result] = [].concat(await query.explain('queryPlanner'));
  return [result.queryPlanner.winningPlan];
}

async function explainOf(query) {
  return (await winningPlansOf(query)).flatMap(stagesOf);
}

// A volume where an index matters: 20 000 mailings over 24 months and 40
// companies, so that a scan is visibly not a lookup.
async function seedVolume() {
  const db = mongoose.connection.db;
  const ObjectId = mongoose.Types.ObjectId;
  const companies = Array.from({ length: 40 }, () => new ObjectId());
  const templates = Array.from({ length: 10 }, () => new ObjectId());
  const day = 24 * 60 * 60 * 1000;
  const start = Date.UTC(2024, 4, 1);
  const docs = (n, make) => Array.from({ length: n }, (_, i) => make(i));
  const at = (i) => new Date(start + (i % 730) * day);
  await db.collection('creations').insertMany(
    docs(20000, (i) => ({
      _company: companies[i % 40],
      _user: new ObjectId(),
      _wireframe: templates[i % 10],
      createdAt: at(i),
      // One email in 200 was exported to an ESP.
      espIds:
        i % 200 === 0
          ? [{ profileId: new ObjectId(), campaignId: `${i}` }]
          : [],
    }))
  );
  // The name of a template is unique.
  await db.collection('wireframes').insertMany(
    docs(2000, (i) => ({
      name: `Template ${i}`,
      _company: companies[i % 40],
      createdAt: at(i),
    }))
  );
  await db.collection('personalizedblocks').insertMany(
    docs(4000, (i) => ({
      _group: companies[i % 40],
      _template: new ObjectId(),
      createdAt: at(i),
    }))
  );
  // The comments and the review decisions: 4000, over the same months.
  await db.collection('comments').insertMany(
    docs(4000, (i) => ({
      _author: new ObjectId(),
      _company: companies[i % 40],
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
  // The users of the companies (the Platform view lists them), and the logs:
  // one in ten written without a user, so with no company.
  // (the email of a user is unique)
  await db.collection('users').insertMany(
    docs(2000, (i) => ({
      _company: companies[i % 40],
      _id: new ObjectId(),
      email: `user-${i}@example.test`,
    }))
  );
  await db.collection('logs').insertMany(
    docs(10000, (i) => ({
      _user: i % 10 === 0 ? null : new ObjectId(),
      _company: i % 10 === 0 ? null : companies[i % 40],
      createdAt: at(i),
    }))
  );
  // The biggest company has many more logs: 10 000 of its own.
  await db.collection('logs').insertMany(
    docs(10000, (i) => ({
      _user: new ObjectId(),
      _company: companies[0],
      createdAt: at(i * 7),
    }))
  );
  // The blocks of the company are on one template, to filter on.
  const blockTemplate = new ObjectId();
  await db.collection('personalizedblocks').insertMany(
    docs(50, (i) => ({
      _group: companies[0],
      _template: blockTemplate,
      createdAt: at(i),
    }))
  );
  return {
    company: companies[0],
    template: templates[0],
    blockTemplate,
  };
}

describeOnMongo('the query plans of the Activity module', () => {
  let company;
  let template;
  let blockTemplate;

  beforeAll(async () => {
    mongoose = await connect();
    require('../../../packages/server/common/models.common.js');
    ({ company, template, blockTemplate } = await seedVolume());
    await Promise.all(Object.values(mongoose.models).map(buildIndexes));
    queries = require('../../../packages/server/activity/activity.queries.js');
    expect(fixture.COMPANY_A).toBeDefined();
  }, 60000);

  afterAll(() => disconnect(mongoose));

  const from = new Date('2025-05-01T00:00:00Z');
  const to = new Date('2026-05-01T00:00:00Z');

  // Turned on by #1646 (emails and templates), #1647 (custom blocks, sign-ins),
  // #1648, #1649 and #1650 (the lists)
  const plan = async (_name, build) => {
    const stages = await explainOf(build());
    expect(stages).not.toContain('COLLSCAN');
    expect(stages).toContain('IXSCAN');
  };

  it.each([
    [
      'the emails series (#1646)',
      () => queries.emailsSeries(company, from, to),
    ],
    [
      'the emails series of a template (#1647)',
      () => queries.emailsSeries(company, from, to, template),
    ],
    [
      'the emails of a month by day',
      () =>
        queries.emailsDaily(
          company,
          new Date('2026-04-01T00:00:00Z'),
          new Date('2026-05-01T00:00:00Z')
        ),
    ],
    [
      'the emails of a month by day, of a template',
      () =>
        queries.emailsDaily(
          company,
          new Date('2026-04-01T00:00:00Z'),
          new Date('2026-05-01T00:00:00Z'),
          template
        ),
    ],
    [
      'the templates available (#1647)',
      () => queries.templatesAvailable(company),
    ],
  ])('%s uses an index and never scans the collection', plan);

  it.each([
    [
      'the custom blocks series (#1647)',
      () => queries.customBlocksSeries(company, from, to),
    ],
    [
      'the custom blocks series of a template (#1647)',
      () => queries.customBlocksSeries(company, from, to, new ObjectId()),
    ],
    ...[0, 1, 2, 3].map((index) => [
      `the active users source ${index}`,
      () => queries.activeUsersSources(company, from, to)[index],
    ]),
    [
      'the first sign-in event (#1647)',
      () => queries.firstSignInEvent(company),
    ],
    [
      'the templates to filter on (#1647)',
      () => queries.templateOptions(company),
    ],
  ])('%s uses an index and never scans the collection', plan);

  const cursor = {
    createdAt: new Date('2026-03-15T10:00:00Z'),
    id: '5f0000000000000000000100',
  };
  it.each([
    [
      'a page of emails (#1648)',
      () => queries.emailsPage(company, '2026-03', null, 25),
    ],
    [
      'the next page of emails, after a cursor (#1648)',
      () => queries.emailsPage(company, '2026-03', cursor, 25),
    ],
    [
      'a page of the emails of a template (#1648)',
      () => queries.emailsPage(company, '2026-03', null, 25, template),
    ],
    [
      'the next page of the emails of a template (#1648)',
      () => queries.emailsPage(company, '2026-03', cursor, 25, template),
    ],
  ])('%s uses an index and never scans the collection', plan);

  it.each([
    [
      'a page of emails',
      () => queries.emailsPage(company, '2026-03', null, 25),
    ],
    [
      'the next page of emails',
      () => queries.emailsPage(company, '2026-03', cursor, 25),
    ],
  ])(
    '%s is read in index order, with no in-memory sort of the month (#1648)',
    async (_name, build) => {
      expect(await explainOf(build())).not.toContain('SORT');
    }
  );

  it.each([
    [
      'a page of custom blocks (#1649)',
      () => queries.customBlocksPage(company, null, null, 25),
    ],
    [
      'the next page of custom blocks (#1649)',
      () => queries.customBlocksPage(company, null, cursor, 25),
    ],
    [
      'a page of the custom blocks of a template (#1649)',
      () => queries.customBlocksPage(company, blockTemplate, null, 25),
    ],
    [
      'a page of ESP exports (#1649)',
      () => queries.espExportsPage(company, null, 25),
    ],
    [
      'the next page of ESP exports (#1649)',
      () => queries.espExportsPage(company, cursor, 25),
    ],
  ])('%s uses an index and never scans the collection', plan);

  it.each([
    ['a page of logs (#1650)', () => queries.logsPage(company, null, 25)],
    [
      'the next page of logs (#1650)',
      () => queries.logsPage(company, cursor, 25),
    ],
  ])('%s uses an index and never scans the collection', plan);

  it.each([
    ['the first page', () => queries.logsPage(company, null, 25)],
    ['the next page', () => queries.logsPage(company, cursor, 25)],
  ])(
    'reads %s of the logs of a company in index order: no sort in memory, a page examines about a page',
    async (_name, build) => {
      const query = build();
      const [result] = [].concat(
        await query.model
          .find(query.filter)
          .sort(query.sort)
          .limit(query.limit)
          .explain('executionStats')
      );
      const { executionStats, queryPlanner } = result;
      expect(stagesOf(queryPlanner.winningPlan)).not.toContain('SORT');
      // The keyset `$or` of a next page reads the same index twice, merged.
      expect([...new Set(indexNamesOf(queryPlanner.winningPlan))]).toEqual([
        '_company_1_createdAt_-1__id_-1',
      ]);
      // The page and the row that says there is a next one, never the logs
      // of the company.
      expect(executionStats.totalDocsExamined).toBeLessThanOrEqual(26);
    }
  );

  it('reads the ESP exports of a company from an index that holds the exported emails only, and examines no email without an export (#1649)', async () => {
    const query = queries.espExportsPage(company, null, 25);
    const [result] = [].concat(
      await query.model
        .find(query.filter)
        .sort(query.sort)
        .limit(query.limit)
        .explain('executionStats')
    );
    expect(result.executionStats.totalDocsExamined).toBe(
      result.executionStats.nReturned
    );
    expect(await explainOf(query)).not.toContain('SORT');
    const names = (await winningPlansOf(query)).flatMap(indexNamesOf);
    expect(names).toEqual(['activity_esp_exports']);
  });

  it('reads the small fields an ESP export shows and never the content of the email (#1649)', () => {
    const { select } = queries.espExportsPage(company, null, 25);
    expect(select.split(' ').sort()).toEqual(
      [
        '_user',
        '_wireframe',
        'author',
        'createdAt',
        'espIds',
        'name',
        'wireframe',
      ].sort()
    );
    expect(select).not.toMatch(/\bdata\b|previewHtml/);
  });

  it('reads the custom blocks of a company without examining any block of another (#1649)', async () => {
    const query = queries.customBlocksPage(company, null, null, 25);
    const [result] = [].concat(
      await query.model
        .find(query.filter)
        .sort(query.sort)
        .limit(query.limit)
        .explain('executionStats')
    );
    // 4000 blocks over 40 companies, plus the 50 of the template: the company's 150 at most.
    expect(result.executionStats.totalDocsExamined).toBeLessThan(200);
  });

  it('reads the emails of a template from an index that holds the template, and the others from the one of the company and the date (#1647)', async () => {
    const names = async (query) =>
      (await winningPlansOf(query)).flatMap(indexNamesOf);
    expect(
      await names(queries.emailsSeries(company, from, to, template))
    ).toEqual(['_company_1__wireframe_1_createdAt_1']);
    expect(await names(queries.emailsSeries(company, from, to))).toEqual([
      '_company_1_createdAt_-1__id_-1__user_1',
    ]);
  });

  it('reads the emails of a month by day from the same indexes as the months', async () => {
    const names = async (query) =>
      (await winningPlansOf(query)).flatMap(indexNamesOf);
    const month = [
      new Date('2026-04-01T00:00:00Z'),
      new Date('2026-05-01T00:00:00Z'),
    ];
    expect(await names(queries.emailsDaily(company, ...month))).toEqual([
      '_company_1_createdAt_-1__id_-1__user_1',
    ]);
    expect(
      await names(queries.emailsDaily(company, ...month, template))
    ).toEqual(['_company_1__wireframe_1_createdAt_1']);
  });

  it('matches the company first, then the date, on the emails (#1646)', async () => {
    const { pipeline } = queries.emailsSeries(company, from, to);
    expect(Object.keys(pipeline[0].$match)).toEqual(['_company', 'createdAt']);
  });

  it.each([
    ['sign-ins', 0],
    ['emails', 1],
    ['custom blocks', 2],
    ['comments', 3],
  ])(
    'reads the %s of the active users from the index alone: no document is fetched',
    async (_name, index) => {
      const stages = await explainOf(
        queries.activeUsersSources(company, from, to)[index]
      );
      expect(stages).toContain('IXSCAN');
      expect(stages).not.toContain('FETCH');
      expect(stages).not.toContain('COLLSCAN');
    }
  );

  it('names the four sources of an active user, and the calls to an ESP are none', () => {
    expect(
      queries.activeUsersSources(company, from, to).map((query) => query.name)
    ).toEqual(['signIns', 'emails', 'customBlocks', 'comments']);
  });

  it('uses $year and $month with the timezone option, never $dateTrunc (#1646)', () => {
    const text = JSON.stringify(
      [
        queries.emailsSeries(company, from, to),
        queries.emailsSeries(company, from, to, template),
        queries.customBlocksSeries(company, from, to),
        ...queries.activeUsersSources(company, from, to),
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

    it('has one index of the blocks by creation, { _group, createdAt, _user, _template } (#1647)', () => {
      const {
        PersonalizedBlocks,
      } = require('../../../packages/server/common/models.common.js');
      const byCreation = declared(PersonalizedBlocks).filter((spec) =>
        spec.startsWith('{"_group":1,"createdAt"')
      );
      expect(byCreation).toEqual([
        JSON.stringify({ _group: 1, createdAt: 1, _user: 1, _template: 1 }),
      ]);
    });

    it('has one index of the emails by creation, { _company, createdAt: -1, _id: -1, _user }, besides the partial one of the exports', () => {
      const {
        Mailings,
      } = require('../../../packages/server/common/models.common.js');
      const byCreation = Mailings.schema
        .indexes()
        .filter(
          ([spec, options]) =>
            JSON.stringify(spec).startsWith('{"_company":1,"createdAt"') &&
            !options.partialFilterExpression
        )
        .map(([spec]) => JSON.stringify(spec));
      expect(byCreation).toEqual([
        JSON.stringify({ _company: 1, createdAt: -1, _id: -1, _user: 1 }),
      ]);
    });

    it('has a partial index on the emails with an ESP export (#1649)', () => {
      const {
        Mailings,
      } = require('../../../packages/server/common/models.common.js');
      const [, options] = Mailings.schema
        .indexes()
        .find(([, opts]) => opts.name === 'activity_esp_exports');
      expect(options.partialFilterExpression).toEqual({
        'espIds.0': { $exists: true },
      });
    });

    it('has { _company, createdAt: -1, _id: -1 } on logs, no index by user, and { _company } on users (#1650)', () => {
      const {
        Logs,
        Users,
      } = require('../../../packages/server/common/models.common.js');
      expect(declared(Logs)).toContain(
        JSON.stringify({ _company: 1, createdAt: -1, _id: -1 })
      );
      expect(declared(Logs)).not.toContain(
        JSON.stringify({ _user: 1, createdAt: 1, _id: 1 })
      );
      expect(declared(Users)).toContain(JSON.stringify({ _company: 1 }));
    });
  });

  it('answers a Company view over 12 months well under the 800 ms target (#1646, measured, not a benchmark)', async () => {
    const started = Date.now();
    await Promise.all(
      [
        queries.emailsSeries(company, from, to),
        queries.customBlocksSeries(company, from, to),
        ...queries.activeUsersSources(company, from, to),
      ].map(({ model, pipeline }) => model.aggregate(pipeline))
    );
    expect(Date.now() - started).toBeLessThan(800);
  });
});
