'use strict';

/**
 * The service functions of the Activity module (epic #1642, ADR 0030):
 * months in Europe/Paris, the series of a period, keyset pagination with
 * authors and templates resolved once per page, and what a figure counts.
 *
 * There is no test database in CI (see tests/helpers/fake-listing-models.js),
 * so the models are the in-memory fakes. What needs an aggregation (the
 * series of a company, the rollups, the query plans) is in
 * activity.series.test.js and activity-queries.explain.test.js, against a
 * real MongoDB (tests/helpers/activity-database.js).
 */

jest.mock('../../../packages/server/common/models.common.js', () => {
  const {
    createListingStore,
  } = require('../../helpers/fake-listing-models.js');
  const { matches } = require('../../helpers/fake-mongo-query.js');
  const store = createListingStore();
  // A model with `find` over a plain list, counting its calls.
  const finder = (name) => {
    const records = [];
    const find = jest.fn((filter = {}) => ({
      lean: () => Promise.resolve(records.filter((r) => matches(r, filter))),
      then: (ok, ko) =>
        Promise.resolve(records.filter((r) => matches(r, filter))).then(ok, ko),
    }));
    const exists = jest.fn(
      async (filter) => !!records.find((r) => matches(r, filter))
    );
    return { name, records, find, exists };
  };
  return {
    Mailings: store.Mailings,
    Workspaces: store.Workspaces,
    Folders: store.Folders,
    Users: finder('Users'),
    Templates: finder('Templates'),
    Logs: finder('Logs'),
    __store: store,
  };
});

const models = require('../../../packages/server/common/models.common.js');
const fixture = require('../../helpers/activity-fixtures.js');

const FIXED_NOW = new Date('2026-04-15T12:00:00Z');

// Turned on by #1646 (company view tracer)
describe('months, in Europe/Paris', () => {
  let months;

  beforeAll(() => {
    months = require('../../../packages/server/activity/activity.months.js');
  });

  it('names the one timezone every query shares', () => {
    expect(months.ACTIVITY_TIMEZONE).toBe('Europe/Paris');
  });

  it('puts 23:30 UTC on 28 February in March, the clock being 00:30 in Paris', () => {
    expect(months.monthOf(new Date('2026-02-28T23:30:00Z'))).toBe('2026-03');
  });

  it('puts 22:30 UTC on 31 March in April (summer time)', () => {
    expect(months.monthOf(new Date('2026-03-31T22:30:00Z'))).toBe('2026-04');
  });

  it('uses winter time in January: 22:30 UTC is still January, 23:30 UTC is February', () => {
    // Winter time is UTC+1: 22:30 UTC is 23:30 in Paris, still January.
    expect(months.monthOf(new Date('2026-01-31T22:30:00Z'))).toBe('2026-01');
    expect(months.monthOf(new Date('2026-01-31T23:30:00Z'))).toBe('2026-02');
  });

  it('lists the months of a period, the current one last, across a year end', () => {
    expect(months.lastMonths(4, new Date('2026-02-10T12:00:00Z'))).toEqual([
      '2025-11',
      '2025-12',
      '2026-01',
      '2026-02',
    ]);
  });

  it('refuses a period above 24 months or below 1', () => {
    expect(() => months.lastMonths(25, FIXED_NOW)).toThrow();
    expect(() => months.lastMonths(0, FIXED_NOW)).toThrow();
  });

  it('gives the first instant of a month in Paris, as UTC', () => {
    // 1 March 2026 00:00 in Paris (UTC+1) is 28 February 23:00 UTC.
    expect(months.startOfMonth('2026-03').toISOString()).toBe(
      '2026-02-28T23:00:00.000Z'
    );
    // 1 April 2026 00:00 in Paris (UTC+2) is 31 March 22:00 UTC.
    expect(months.startOfMonth('2026-04').toISOString()).toBe(
      '2026-03-31T22:00:00.000Z'
    );
  });
});

// Turned on by #1648 (summary table and emails drill-down)
describe('the emails of a month, paginated by keyset', () => {
  let listEmails;

  // Adds one email to the 60 seeded below.
  const seedExtra = async (mailing) => {
    const stored = await models.Mailings.find({});
    models.__store.seed({ mailings: [...stored, mailing] });
  };

  beforeAll(() => {
    ({
      listEmails,
    } = require('../../../packages/server/activity/activity.service.js'));
  });

  // 60 emails created in March 2026 by company A.
  beforeEach(() => {
    models.Users.find.mockClear();
    models.Templates.find.mockClear();
    models.Users.records.splice(
      0,
      Infinity,
      { _id: fixture.USER_A1, name: 'First author' },
      { _id: fixture.USER_A2, name: 'Second author' }
    );
    models.Templates.records.splice(
      0,
      Infinity,
      {
        _id: fixture.TEMPLATE_A1,
        name: 'Newsletter',
        _company: fixture.COMPANY_A,
      },
      { _id: fixture.TEMPLATE_A2, name: 'Promo', _company: fixture.COMPANY_A }
    );
    models.__store.seed({
      mailings: Array.from({ length: 60 }, (_, i) => ({
        _id: `5f0000000000000000000${String(100 + i)}`,
        _company: fixture.COMPANY_A,
        _user: i % 2 ? fixture.USER_A1 : fixture.USER_A2,
        _wireframe: i % 3 ? fixture.TEMPLATE_A1 : fixture.TEMPLATE_A2,
        name: `Email ${i}`,
        createdAt: new Date(Date.UTC(2026, 2, 10, i % 24, 0, 0)),
      })),
    });
  });

  it('returns 25 rows by default and a cursor while there are more', async () => {
    const page = await listEmails({
      companyId: fixture.COMPANY_A,
      month: '2026-03',
    });
    expect(page.items).toHaveLength(25);
    expect(page.nextCursor).toEqual(expect.any(String));
  });

  it('walks the whole month with no row twice and none missing', async () => {
    const seen = [];
    let cursor;
    do {
      const page = await listEmails({
        companyId: fixture.COMPANY_A,
        month: '2026-03',
        cursor,
      });
      seen.push(...page.items.map((item) => item.id));
      cursor = page.nextCursor;
    } while (cursor);
    expect(seen).toHaveLength(60);
    expect(new Set(seen).size).toBe(60);
  });

  it('ends the last page with no cursor', async () => {
    const first = await listEmails({
      companyId: fixture.COMPANY_A,
      month: '2026-03',
      limit: 60,
    });
    expect(first.items).toHaveLength(60);
    expect(first.nextCursor).toBeNull();
  });

  it('shows name, author, template, location and date of each email', async () => {
    const page = await listEmails({
      companyId: fixture.COMPANY_A,
      month: '2026-03',
      limit: 1,
    });
    expect(page.items[0]).toEqual(
      expect.objectContaining({
        id: expect.any(String),
        name: expect.any(String),
        author: expect.stringMatching(/author$/),
        template: expect.stringMatching(/Newsletter|Promo/),
        location: expect.anything(),
        createdAt: expect.any(Date),
      })
    );
  });

  it('resolves authors and templates with one query each per page, not one per row', async () => {
    await listEmails({ companyId: fixture.COMPANY_A, month: '2026-03' });
    expect(models.Users.find).toHaveBeenCalledTimes(1);
    expect(models.Templates.find).toHaveBeenCalledTimes(1);
  });

  it('keeps an email at the month boundary in its Paris month', async () => {
    await seedExtra({
      _id: '5f0000000000000000000999',
      _company: fixture.COMPANY_A,
      _user: fixture.USER_A1,
      _wireframe: fixture.TEMPLATE_A1,
      name: 'Boundary',
      createdAt: new Date('2026-02-28T23:30:00Z'),
    });
    const march = await listEmails({
      companyId: fixture.COMPANY_A,
      month: '2026-03',
      limit: 100,
    });
    const february = await listEmails({
      companyId: fixture.COMPANY_A,
      month: '2026-02',
      limit: 100,
    });
    expect(march.items.map((i) => i.name)).toContain('Boundary');
    expect(february.items.map((i) => i.name)).not.toContain('Boundary');
  });

  it('never returns the email of another company', async () => {
    await seedExtra({
      _id: '5f0000000000000000000998',
      _company: fixture.COMPANY_B,
      name: 'Not yours',
      createdAt: new Date('2026-03-10T10:00:00Z'),
    });
    const page = await listEmails({
      companyId: fixture.COMPANY_A,
      month: '2026-03',
      limit: 100,
    });
    expect(page.items.map((i) => i.name)).not.toContain('Not yours');
  });

  it('narrows the emails to a template of the company', async () => {
    const page = await listEmails({
      companyId: fixture.COMPANY_A,
      month: '2026-03',
      templateId: fixture.TEMPLATE_A2,
      limit: 100,
    });
    // Emails 0, 3, 6, ... of the 60 seeded use the second template.
    expect(page.items).toHaveLength(20);
    expect(new Set(page.items.map((item) => item.template))).toEqual(
      new Set(['Promo'])
    );
  });

  it("refuses a template that is not the company's, as one that does not exist", async () => {
    models.Templates.records.push({
      _id: fixture.TEMPLATE_B1,
      name: 'Other',
      _company: fixture.COMPANY_B,
    });
    await expect(
      listEmails({
        companyId: fixture.COMPANY_A,
        month: '2026-03',
        templateId: fixture.TEMPLATE_B1,
      })
    ).rejects.toMatchObject({ status: 404 });
    await expect(
      listEmails({
        companyId: fixture.COMPANY_A,
        month: '2026-03',
        templateId: '507f1f77bcf86cd799439fff',
      })
    ).rejects.toMatchObject({ status: 404 });
  });

  it('locates an email from its workspace down, whatever its depth', async () => {
    const WORKSPACE = '5f00000000000000000000a1';
    const FOLDER = '5f00000000000000000000b1';
    const SUBFOLDER = '5f00000000000000000000b2';
    models.__store.seed({
      workspaces: [
        { _id: WORKSPACE, name: 'Marketing', _company: fixture.COMPANY_A },
      ],
      folders: [
        {
          _id: FOLDER,
          name: 'Spring',
          _workspace: WORKSPACE,
          _parentFolder: null,
        },
        {
          _id: SUBFOLDER,
          name: 'Launch',
          _workspace: null,
          _parentFolder: FOLDER,
        },
      ],
      mailings: [
        ['In workspace', { _workspace: WORKSPACE }, 3],
        ['In folder', { _workspace: null, _parentFolder: FOLDER }, 2],
        ['In subfolder', { _workspace: null, _parentFolder: SUBFOLDER }, 1],
      ].map(([name, place, day]) => ({
        _id: `5f000000000000000000${day}000`.slice(0, 24),
        _company: fixture.COMPANY_A,
        _user: fixture.USER_A1,
        _wireframe: fixture.TEMPLATE_A1,
        name,
        ...place,
        createdAt: new Date(Date.UTC(2026, 2, 10 + day, 9, 0, 0)),
      })),
    });
    const { items } = await listEmails({
      companyId: fixture.COMPANY_A,
      month: '2026-03',
    });
    expect(Object.fromEntries(items.map((i) => [i.name, i.location]))).toEqual({
      'In workspace': { workspace: 'Marketing' },
      'In folder': { workspace: 'Marketing', folder: 'Spring' },
      'In subfolder': {
        workspace: 'Marketing',
        folder: 'Spring',
        subfolder: 'Launch',
      },
    });
  });

  it('refuses a month that is not YYYY-MM, a limit above 100, and a limit below 1', async () => {
    const base = { companyId: fixture.COMPANY_A, month: '2026-03' };
    await expect(
      listEmails({ ...base, month: '2026-3' })
    ).rejects.toMatchObject({ status: 400 });
    await expect(
      listEmails({ ...base, month: '2026-13' })
    ).rejects.toMatchObject({ status: 400 });
    await expect(listEmails({ ...base, limit: 101 })).rejects.toMatchObject({
      status: 400,
    });
    await expect(listEmails({ ...base, limit: 0 })).rejects.toMatchObject({
      status: 400,
    });
  });

  it('rejects a cursor whose date is out of range, as any other forged one', async () => {
    const forged = Buffer.from(
      JSON.stringify({ t: 8.64e15 + 1, i: '5f0000000000000000000100' })
    ).toString('base64url');
    await expect(
      listEmails({
        companyId: fixture.COMPANY_A,
        month: '2026-03',
        cursor: forged,
      })
    ).rejects.toMatchObject({ status: 400 });
  });

  it("names no folder of a workspace that is not the company's", async () => {
    models.__store.seed({
      workspaces: [
        {
          _id: '5f00000000000000000000a9',
          name: 'Foreign',
          _company: fixture.COMPANY_B,
        },
      ],
      folders: [
        {
          _id: '5f00000000000000000000b9',
          name: 'Foreign folder',
          _workspace: '5f00000000000000000000a9',
          _parentFolder: null,
        },
      ],
      mailings: [
        {
          _id: '5f0000000000000000000777',
          _company: fixture.COMPANY_A,
          _user: fixture.USER_A1,
          _wireframe: fixture.TEMPLATE_A1,
          _parentFolder: '5f00000000000000000000b9',
          name: 'Misplaced',
          createdAt: new Date('2026-03-10T10:00:00Z'),
        },
      ],
    });
    const { items } = await listEmails({
      companyId: fixture.COMPANY_A,
      month: '2026-03',
    });
    expect(items[0].location).toEqual({});
  });

  it('rejects a cursor that was not issued by the service', async () => {
    await expect(
      listEmails({
        companyId: fixture.COMPANY_A,
        month: '2026-03',
        cursor: Buffer.from('{"$gt":""}').toString('base64'),
      })
    ).rejects.toThrow();
  });
});

// Turned on by #1649 (custom blocks and ESP exports lists)
describe.skip('the custom blocks and the ESP exports', () => {
  let service;

  beforeAll(() => {
    service = require('../../../packages/server/activity/activity.service.js');
  });

  it('narrows the custom blocks to a template', async () => {
    const page = await service.listCustomBlocks({
      companyId: fixture.COMPANY_A,
      templateId: fixture.TEMPLATE_A1,
    });
    expect(page.items.map((block) => block.name).sort()).toEqual([
      'Banner',
      'Hero',
    ]);
  });

  it('lists the exports of the company with ESP type, profile, campaign, email and creation month', async () => {
    const page = await service.listEspExports({
      companyId: fixture.COMPANY_A,
    });
    page.items.forEach((row) =>
      expect(Object.keys(row).sort()).toEqual(
        ['campaign', 'createdMonth', 'email', 'espType', 'id', 'profile'].sort()
      )
    );
  });

  it('invents no export date', async () => {
    const page = await service.listEspExports({
      companyId: fixture.COMPANY_A,
    });
    page.items.forEach((row) => {
      expect(row).not.toHaveProperty('exportedAt');
      expect(row).not.toHaveProperty('sentAt');
    });
  });
});

// Turned on by #1650 (API and ESP call log of the company)
describe.skip('the call log of a company', () => {
  let listLogs;

  beforeAll(() => {
    ({
      listLogs,
    } = require('../../../packages/server/activity/activity.service.js'));
  });

  beforeEach(() => {
    models.Users.records.splice(
      0,
      Infinity,
      { _id: fixture.USER_A1, _company: fixture.COMPANY_A },
      { _id: fixture.USER_B1, _company: fixture.COMPANY_B }
    );
    models.Logs.records.splice(
      0,
      Infinity,
      {
        _id: 'l1',
        _user: fixture.USER_A1,
        responseStatus: 200,
        response: 'ok',
      },
      {
        _id: 'l2',
        _user: fixture.USER_B1,
        responseStatus: 200,
        response: 'other',
      },
      { _id: 'l3', _user: null, responseStatus: 200, response: 'bootstrap' },
      {
        _id: 'l4',
        _user: fixture.USER_A1,
        responseStatus: 502,
        response: 'e'.repeat(1000),
      }
    );
  });

  it('returns the logs of the users of the company, and only those', async () => {
    const page = await listLogs({ companyId: fixture.COMPANY_A });
    expect(page.items.map((log) => log.id).sort()).toEqual(['l1', 'l4']);
  });

  it('never returns a log with no user to a company admin', async () => {
    const page = await listLogs({ companyId: fixture.COMPANY_A });
    expect(page.items.map((log) => log.id)).not.toContain('l3');
  });

  it('truncates the body to 256 characters and keeps the status', async () => {
    const page = await listLogs({ companyId: fixture.COMPANY_A });
    const failed = page.items.find((log) => log.id === 'l4');
    expect(failed.status).toBe(502);
    expect(failed.body).toHaveLength(256);
    expect(failed).not.toHaveProperty('response');
  });

  it('keeps the logs without a user for the super admin', async () => {
    const page = await listLogs({ withoutUser: true });
    expect(page.items.map((log) => log.id)).toEqual(['l3']);
  });
});
