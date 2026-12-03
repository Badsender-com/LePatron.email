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
  // A model whose `find` also takes `sort`, `limit` and `select`, as the
  // lists of blocks and profiles read it.
  const listFinder = (name) => {
    const { sortedBy } = require('../../helpers/fake-mongo-query.js');
    const records = [];
    const find = jest.fn((filter = {}) => {
      let order;
      let max;
      const run = () => {
        const sorted = sortedBy(
          order,
          records.filter((r) => matches(r, filter))
        );
        return max === undefined ? sorted : sorted.slice(0, max);
      };
      const chain = {
        sort: (spec) => {
          order = spec;
          return chain;
        },
        limit: (count) => {
          max = count;
          return chain;
        },
        select: () => chain,
        lean: () => Promise.resolve(run()),
        then: (ok, ko) => Promise.resolve(run()).then(ok, ko),
      };
      return chain;
    });
    return { name, records, find };
  };
  return {
    Mailings: store.Mailings,
    Workspaces: store.Workspaces,
    Folders: store.Folders,
    Users: listFinder('Users'),
    Templates: finder('Templates'),
    Logs: listFinder('Logs'),
    PersonalizedBlocks: listFinder('PersonalizedBlocks'),
    Profiles: listFinder('Profiles'),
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

  it('refuses a period above the safety limit or below 1', () => {
    expect(months.lastMonths(240, FIXED_NOW)).toHaveLength(240);
    expect(() => months.lastMonths(241, FIXED_NOW)).toThrow();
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
describe('the custom blocks and the ESP exports', () => {
  let service;

  beforeAll(() => {
    service = require('../../../packages/server/activity/activity.service.js');
  });

  const seedBlocks = (blocks = fixture.CUSTOM_BLOCKS) =>
    models.PersonalizedBlocks.records.splice(
      0,
      Infinity,
      ...blocks.map((block) => ({ ...block }))
    );

  beforeEach(() => {
    seedBlocks();
    models.Users.records.splice(
      0,
      Infinity,
      { _id: fixture.USER_A1, name: 'First author' },
      { _id: fixture.USER_B1, name: 'Other company author' }
    );
    models.Templates.records.splice(
      0,
      Infinity,
      ...fixture.TEMPLATES.map((template) => ({ ...template }))
    );
  });

  describe('custom blocks', () => {
    it('lists the blocks of the company, newest first, and none of another company', async () => {
      const page = await service.listCustomBlocks({
        companyId: fixture.COMPANY_A,
      });
      expect(page.items.map((block) => block.name)).toEqual([
        'Banner',
        'Footer',
        'Hero',
      ]);
      expect(page.nextCursor).toBeNull();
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

    it('refuses the template of another company as one that does not exist', async () => {
      await expect(
        service.listCustomBlocks({
          companyId: fixture.COMPANY_A,
          templateId: fixture.TEMPLATE_B1,
        })
      ).rejects.toMatchObject({ status: 404, message: 'TEMPLATE_NOT_FOUND' });
    });

    it('shows the name, the category, the template, the author and the creation date of each block', async () => {
      models.PersonalizedBlocks.records.push({
        _id: 'b5',
        _group: fixture.COMPANY_A,
        _template: fixture.TEMPLATE_A2,
        _user: fixture.USER_A1,
        name: 'Newest',
        category: 'Headers',
        content: { secret: 'markup that must not be sent' },
        createdAt: new Date('2026-05-01T10:00:00Z'),
      });
      const page = await service.listCustomBlocks({
        companyId: fixture.COMPANY_A,
        limit: 1,
      });
      expect(page.items).toEqual([
        {
          id: 'b5',
          name: 'Newest',
          category: 'Headers',
          template: 'Promo',
          author: 'First author',
          createdAt: new Date('2026-05-01T10:00:00Z'),
        },
      ]);
    });

    it('walks all the blocks by pages with none twice and none missing, ties included', async () => {
      const tied = new Date('2026-03-10T10:00:00Z');
      seedBlocks(
        Array.from({ length: 7 }, (_, i) => ({
          _id: `5f00000000000000000002${String(10 + i)}`,
          _group: fixture.COMPANY_A,
          _template: fixture.TEMPLATE_A1,
          name: `Block ${i}`,
          createdAt: i < 5 ? tied : new Date(tied.getTime() - i * 1000),
        }))
      );
      const seen = [];
      let cursor;
      do {
        const page = await service.listCustomBlocks({
          companyId: fixture.COMPANY_A,
          cursor,
          limit: 3,
        });
        seen.push(...page.items.map((block) => block.id));
        cursor = page.nextCursor;
      } while (cursor);
      expect(seen).toHaveLength(7);
      expect(new Set(seen).size).toBe(7);
    });

    it('rejects a cursor that was not issued by the service', async () => {
      await expect(
        service.listCustomBlocks({
          companyId: fixture.COMPANY_A,
          cursor: Buffer.from('{"$gt":""}').toString('base64'),
        })
      ).rejects.toThrow();
    });

    it('rejects a page size above 100 and a company or template that is not an id', async () => {
      await expect(
        service.listCustomBlocks({ companyId: fixture.COMPANY_A, limit: 101 })
      ).rejects.toMatchObject({ status: 400 });
      await expect(
        service.listCustomBlocks({ companyId: { $ne: '' } })
      ).rejects.toMatchObject({ status: 400 });
      await expect(
        service.listCustomBlocks({
          companyId: fixture.COMPANY_A,
          templateId: { $ne: '' },
        })
      ).rejects.toMatchObject({ status: 400 });
    });
  });

  describe('ESP exports', () => {
    const PROFILE_A1 = '507f1f77bcf86cd799439a31';
    const PROFILE_A2 = '507f1f77bcf86cd799439a32';
    const PROFILE_B1 = '507f1f77bcf86cd799439b31';

    beforeEach(() => {
      models.Profiles.records.splice(
        0,
        Infinity,
        {
          _id: PROFILE_A1,
          _company: fixture.COMPANY_A,
          name: 'Newsletter profile',
          type: 'SENDINBLUE',
        },
        {
          _id: PROFILE_A2,
          _company: fixture.COMPANY_A,
          name: 'Promo profile',
          type: 'ACTITO',
        },
        {
          _id: PROFILE_B1,
          _company: fixture.COMPANY_B,
          name: 'Other profile',
          type: 'ADOBE',
        }
      );
      models.__store.seed({
        mailings: [
          {
            _id: '5f0000000000000000000301',
            _company: fixture.COMPANY_A,
            name: 'Exported once',
            _user: fixture.USER_A1,
            author: 'Name stored on the email',
            _wireframe: fixture.TEMPLATE_A1,
            createdAt: new Date('2026-02-28T23:30:00Z'),
            espIds: [{ profileId: PROFILE_A1, campaignId: '4512' }],
          },
          {
            _id: '5f0000000000000000000302',
            _company: fixture.COMPANY_A,
            name: 'Exported twice',
            _user: '507f1f77bcf86cd799439aee',
            author: 'Former member',
            _wireframe: fixture.TEMPLATE_A2,
            createdAt: new Date('2026-04-02T08:00:00Z'),
            espIds: [
              { profileId: PROFILE_A1, campaignId: '77' },
              {
                profileId: PROFILE_A2,
                campaignId: 'abc-9',
                exportedAt: new Date('2026-04-05T10:15:00Z'),
              },
            ],
          },
          {
            _id: '5f0000000000000000000303',
            _company: fixture.COMPANY_A,
            name: 'Never exported',
            createdAt: new Date('2026-04-03T08:00:00Z'),
            espIds: [],
          },
          {
            _id: '5f0000000000000000000304',
            _company: fixture.COMPANY_A,
            name: 'Profile deleted',
            _user: fixture.USER_A1,
            _wireframe: '507f1f77bcf86cd799439aef',
            wireframe: 'Old template',
            createdAt: new Date('2026-01-03T08:00:00Z'),
            espIds: [
              {
                profileId: '507f1f77bcf86cd799439aff',
                campaignId: '5',
                exportedAt: 'not a date',
              },
            ],
          },
          {
            _id: '5f0000000000000000000305',
            _company: fixture.COMPANY_B,
            name: 'Other company export',
            createdAt: new Date('2026-04-04T08:00:00Z'),
            espIds: [{ profileId: PROFILE_B1, campaignId: '900' }],
          },
          {
            // An export to a profile of another company is never named.
            _id: '5f0000000000000000000306',
            _company: fixture.COMPANY_A,
            name: 'Foreign profile',
            _wireframe: fixture.TEMPLATE_B1,
            createdAt: new Date('2026-01-04T08:00:00Z'),
            espIds: [{ profileId: PROFILE_B1, campaignId: '901' }],
          },
        ],
      });
    });

    it('lists the exports of the company with creation date, author, ESP type, profile, email, template and campaign', async () => {
      const page = await service.listEspExports({
        companyId: fixture.COMPANY_A,
      });
      expect(page.items).toEqual([
        {
          id: '5f0000000000000000000302:0',
          mailingId: '5f0000000000000000000302',
          createdAt: new Date('2026-04-02T08:00:00Z'),
          exportedAt: null,
          // The account is gone: the name stored on the email.
          author: 'Former member',
          espType: 'SENDINBLUE',
          profile: 'Newsletter profile',
          email: 'Exported twice',
          template: 'Promo',
          campaign: '77',
        },
        {
          id: '5f0000000000000000000302:1',
          mailingId: '5f0000000000000000000302',
          createdAt: new Date('2026-04-02T08:00:00Z'),
          exportedAt: new Date('2026-04-05T10:15:00Z'),
          author: 'Former member',
          espType: 'ACTITO',
          profile: 'Promo profile',
          email: 'Exported twice',
          template: 'Promo',
          campaign: 'abc-9',
        },
        {
          id: '5f0000000000000000000301:0',
          mailingId: '5f0000000000000000000301',
          createdAt: new Date('2026-02-28T23:30:00Z'),
          exportedAt: null,
          // The account as it is now, not the name stored on the email.
          author: 'First author',
          espType: 'SENDINBLUE',
          profile: 'Newsletter profile',
          email: 'Exported once',
          template: 'Newsletter',
          campaign: '4512',
        },
        {
          id: '5f0000000000000000000306:0',
          mailingId: '5f0000000000000000000306',
          createdAt: new Date('2026-01-04T08:00:00Z'),
          exportedAt: null,
          author: null,
          espType: null,
          profile: null,
          email: 'Foreign profile',
          // A template of another company is never named.
          template: null,
          campaign: '901',
        },
        {
          id: '5f0000000000000000000304:0',
          mailingId: '5f0000000000000000000304',
          createdAt: new Date('2026-01-03T08:00:00Z'),
          exportedAt: null,
          author: 'First author',
          espType: null,
          profile: null,
          email: 'Profile deleted',
          // The template is gone: the name stored on the email.
          template: 'Old template',
          campaign: '5',
        },
      ]);
      expect(page.nextCursor).toBeNull();
    });

    it('lists the keys of an export and nothing else', async () => {
      const page = await service.listEspExports({
        companyId: fixture.COMPANY_A,
      });
      page.items.forEach((row) =>
        expect(Object.keys(row).sort()).toEqual(
          [
            'author',
            'campaign',
            'createdAt',
            'email',
            'espType',
            'exportedAt',
            'id',
            'mailingId',
            'profile',
            'template',
          ].sort()
        )
      );
    });

    it('resolves the authors and the templates of a page with one query each', async () => {
      models.Users.find.mockClear();
      models.Templates.find.mockClear();
      await service.listEspExports({ companyId: fixture.COMPANY_A });
      expect(models.Users.find).toHaveBeenCalledTimes(1);
      expect(models.Templates.find).toHaveBeenCalledTimes(1);
    });

    it('asks for the name of the author and of the template only, and for the name and the type of the profile only', async () => {
      models.Users.find.mockClear();
      models.Templates.find.mockClear();
      models.Profiles.find.mockClear();
      await service.listEspExports({ companyId: fixture.COMPANY_A });
      expect(models.Users.find.mock.calls[0][1]).toBe('name');
      expect(models.Templates.find.mock.calls[0][1]).toBe('name');
      expect(models.Profiles.find.mock.calls[0][1]).toBe('name type');
    });

    it('never lets a field of the profile or of the email out but the ones listed', async () => {
      models.Profiles.records[0].apiKey = 'SECRET-API-KEY';
      models.Profiles.records[0].accessToken = 'SECRET-TOKEN';
      const page = await service.listEspExports({
        companyId: fixture.COMPANY_A,
      });
      expect(JSON.stringify(page)).not.toMatch(/SECRET/);
    });

    it('gives the stored date of an export, and null when there is none or it is not a date', async () => {
      const page = await service.listEspExports({
        companyId: fixture.COMPANY_A,
      });
      const byId = (id) => page.items.find((row) => row.id === id);
      expect(byId('5f0000000000000000000302:1').exportedAt).toEqual(
        new Date('2026-04-05T10:15:00Z')
      );
      // Older exports hold none: it is never made up, from the creation or
      // from the last change of the email.
      expect(byId('5f0000000000000000000302:0').exportedAt).toBeNull();
      expect(byId('5f0000000000000000000301:0').exportedAt).toBeNull();
      expect(byId('5f0000000000000000000304:0').exportedAt).toBeNull();
      page.items.forEach((row) => expect(row).not.toHaveProperty('sentAt'));
    });

    it('never lists an export of another company', async () => {
      const page = await service.listEspExports({
        companyId: fixture.COMPANY_A,
      });
      expect(page.items.map((row) => row.email)).not.toContain(
        'Other company export'
      );
    });

    it('pages by email, newest first, and walks them all with none twice', async () => {
      const seen = [];
      let cursor;
      do {
        const page = await service.listEspExports({
          companyId: fixture.COMPANY_A,
          cursor,
          limit: 2,
        });
        seen.push(...page.items.map((row) => row.id));
        cursor = page.nextCursor;
      } while (cursor);
      expect(seen).toEqual([
        '5f0000000000000000000302:0',
        '5f0000000000000000000302:1',
        '5f0000000000000000000301:0',
        '5f0000000000000000000306:0',
        '5f0000000000000000000304:0',
      ]);
    });

    it('shows a malformed export reference as unknown instead of failing the page', async () => {
      models.Profiles.find.mockClear();
      models.__store.seed({
        mailings: [
          {
            _id: '5f00000000000000000003aa',
            _company: fixture.COMPANY_A,
            name: 'Odd reference',
            createdAt: new Date('2026-05-01T08:00:00Z'),
            espIds: [
              { profileId: { $ne: null }, campaignId: { nested: 'object' } },
              { profileId: 'not-an-id', campaignId: 12 },
              null,
            ],
          },
        ],
      });
      const page = await service.listEspExports({
        companyId: fixture.COMPANY_A,
      });
      expect(
        page.items.map(({ profile, campaign }) => [profile, campaign])
      ).toEqual([
        [null, null],
        [null, '12'],
        [null, null],
      ]);
      // No profile was asked for: none of the references holds an id.
      expect(models.Profiles.find).not.toHaveBeenCalled();
    });

    it('resolves the profiles of a page with one query', async () => {
      models.Profiles.find.mockClear();
      await service.listEspExports({ companyId: fixture.COMPANY_A });
      expect(models.Profiles.find).toHaveBeenCalledTimes(1);
    });

    it('rejects a cursor that was not issued by the service and a page size out of bounds', async () => {
      await expect(
        service.listEspExports({
          companyId: fixture.COMPANY_A,
          cursor: Buffer.from('{"$gt":""}').toString('base64'),
        })
      ).rejects.toMatchObject({ status: 400 });
      await expect(
        service.listEspExports({ companyId: fixture.COMPANY_A, limit: 0 })
      ).rejects.toMatchObject({ status: 400 });
    });
  });
});

// Turned on by #1650 (API and ESP call log of the company)
describe('the call log of a company', () => {
  let listLogs;
  // What the route sends of a page: the view of each log the service read
  // (activity.logs.js), never the stored log.
  const {
    logView,
  } = require('../../../packages/server/activity/activity.logs.js');
  const viewsOf = (page) => page.items.map(logView);

  beforeAll(() => {
    ({
      listLogs,
    } = require('../../../packages/server/activity/activity.service.js'));
  });

  beforeEach(() => {
    models.Users.find.mockClear();
    models.Logs.find.mockClear();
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
        response: 'error '.repeat(200),
      }
    );
  });

  it('returns the logs of the users of the company, and only those', async () => {
    const page = await listLogs({ companyId: fixture.COMPANY_A });
    expect(
      viewsOf(page)
        .map((log) => log.id)
        .sort()
    ).toEqual(['l1', 'l4']);
  });

  it('never returns a log with no user to a company admin', async () => {
    const page = await listLogs({ companyId: fixture.COMPANY_A });
    expect(viewsOf(page).map((log) => log.id)).not.toContain('l3');
  });

  it('truncates the body to 256 characters and keeps the status', async () => {
    const page = await listLogs({ companyId: fixture.COMPANY_A });
    const failed = viewsOf(page).find((log) => log.id === 'l4');
    expect(failed.status).toBe(502);
    expect(failed.body).toHaveLength(256);
    expect(failed).not.toHaveProperty('response');
  });

  it('lists no log without a user, whatever the company', async () => {
    const page = await listLogs({ companyId: fixture.COMPANY_A });
    expect(viewsOf(page).map((log) => log.id)).not.toContain('l3');
  });

  it('answers nothing for a company with no user, and reads no log', async () => {
    models.Users.records.splice(0, Infinity);
    const page = await listLogs({ companyId: fixture.COMPANY_A });
    expect(page).toEqual({ items: [], nextCursor: null });
    expect(models.Logs.find).not.toHaveBeenCalled();
  });

  it('never sends the stored request: it holds credentials and headers', async () => {
    models.Logs.records.push({
      _id: 'l5',
      _user: fixture.USER_A1,
      responseStatus: 401,
      response: 'denied',
      query: '{"headers":{"Authorization":"Bearer SECRET-HEADER"}}',
    });
    const page = await listLogs({ companyId: fixture.COMPANY_A });
    expect(JSON.stringify(viewsOf(page))).not.toContain('SECRET-HEADER');
    viewsOf(page).forEach((log) => expect(log).not.toHaveProperty('query'));
  });

  it('shows no secret of a response, even one cut by the truncation', async () => {
    models.Logs.records.push({
      _id: 'l6',
      _user: fixture.USER_A1,
      responseStatus: 400,
      response: `${'x'.repeat(
        240
      )} {"access_token":"SECRET-ACCESS-TOKEN"} contact jane.doe@example.com`,
    });
    const page = await listLogs({ companyId: fixture.COMPANY_A });
    const shown = viewsOf(page).find((log) => log.id === 'l6');
    expect(shown.body).not.toContain('SECRET');
    expect(JSON.stringify(viewsOf(page))).not.toContain('jane.doe');
  });

  it('reads no user when the caller already holds the ids of the company', async () => {
    const page = await listLogs({
      companyId: fixture.COMPANY_A,
      userIds: [String(fixture.USER_A1)],
    });
    expect(
      viewsOf(page)
        .map((log) => log.id)
        .sort()
    ).toEqual(['l1', 'l4']);
    expect(models.Users.find).not.toHaveBeenCalled();
  });

  describe('the users a log list reads', () => {
    const logger = require('../../../packages/server/utils/logger.js');
    const {
      logUserIdsOf,
    } = require('../../../packages/server/activity/activity.service.js');
    const {
      MAX_COMPANY_USERS,
    } = require('../../../packages/server/activity/activity.queries.js');
    const usersOfA = (count) =>
      Array.from({ length: count }, (_, i) => ({
        _id: (i + 1).toString(16).padStart(24, '0'),
        _company: fixture.COMPANY_A,
      }));

    beforeEach(() => jest.spyOn(logger, 'warn').mockImplementation(() => {}));
    afterEach(() => logger.warn.mockRestore());

    it('are the ids of the users of the company, as strings', async () => {
      expect(await logUserIdsOf(fixture.COMPANY_A)).toEqual([
        String(fixture.USER_A1),
      ]);
      expect(logger.warn).not.toHaveBeenCalled();
    });

    it('stop at the limit, with a warning that the logs of the others are left out', async () => {
      models.Users.records.splice(
        0,
        Infinity,
        ...usersOfA(MAX_COMPANY_USERS + 5)
      );
      const ids = await logUserIdsOf(fixture.COMPANY_A);
      expect(ids).toHaveLength(MAX_COMPANY_USERS);
      expect(logger.warn).toHaveBeenCalledTimes(1);
      expect(logger.warn.mock.calls[0][0]).toContain(fixture.COMPANY_A);
    });

    it('refuse a company id that is not a string', async () => {
      await expect(
        logUserIdsOf({ $ne: fixture.COMPANY_A })
      ).rejects.toMatchObject({ status: 400 });
    });
  });

  it('looks the users up by company, nothing else', async () => {
    await listLogs({ companyId: fixture.COMPANY_A });
    const [filter] = models.Users.find.mock.calls[0];
    expect(Object.keys(filter)).toEqual(['_company']);
    expect(String(filter._company)).toBe(fixture.COMPANY_A);
  });

  it('refuses a company id that is not a string', async () => {
    await expect(
      listLogs({ companyId: { $ne: fixture.COMPANY_A } })
    ).rejects.toMatchObject({ status: 400 });
  });

  it('asks for a company', async () => {
    await expect(listLogs({})).rejects.toMatchObject({ status: 400 });
  });

  describe('a company with many users', () => {
    // 250 users, three log queries of at most 100 users each.
    const hex = (n) => n.toString(16).padStart(24, '0');

    beforeEach(() => {
      models.Users.records.splice(
        0,
        Infinity,
        ...Array.from({ length: 250 }, (_, i) => ({
          _id: hex(i + 1),
          _company: fixture.COMPANY_A,
        }))
      );
      models.Logs.records.splice(
        0,
        Infinity,
        ...Array.from({ length: 250 }, (_, i) => ({
          _id: hex(1000 + i),
          _user: hex(i + 1),
          responseStatus: 200,
          response: `call ${i}`,
          // The newest logs are the ones of the last users.
          createdAt: new Date(Date.UTC(2026, 2, 10, 0, 0, i)),
        }))
      );
    });

    it('reads the logs by chunks of at most 100 users, so that MongoDB can merge them in index order', async () => {
      await listLogs({ companyId: fixture.COMPANY_A, limit: 10 });
      const filters = models.Logs.find.mock.calls.map(([filter]) => filter);
      expect(filters).toHaveLength(3);
      filters.forEach((filter) =>
        expect(filter._user.$in.length).toBeLessThanOrEqual(100)
      );
    });

    it('still answers the newest logs of the whole company, page after page', async () => {
      const first = await listLogs({ companyId: fixture.COMPANY_A, limit: 10 });
      expect(viewsOf(first).map((log) => log.body)).toEqual(
        Array.from({ length: 10 }, (_, i) => `call ${249 - i}`)
      );
      const second = await listLogs({
        companyId: fixture.COMPANY_A,
        limit: 10,
        cursor: first.nextCursor,
      });
      expect(viewsOf(second)[0].body).toBe('call 239');
    });
  });

  describe('paginated by keyset', () => {
    beforeEach(() => {
      models.Logs.records.splice(
        0,
        Infinity,
        ...Array.from({ length: 60 }, (_, i) => ({
          _id: `5f0000000000000000000${String(100 + i)}`,
          _user: i % 2 ? fixture.USER_A1 : null,
          responseStatus: 200,
          response: `call ${i}`,
          createdAt: new Date(Date.UTC(2026, 2, 10, 0, 0, Math.floor(i / 3))),
        }))
      );
    });

    it('walks the logs of a company with no row twice and none missing', async () => {
      const total = 30;
      const scope = { companyId: fixture.COMPANY_A };
      {
        const seen = [];
        let cursor;
        do {
          const page = await listLogs({ ...scope, cursor, limit: 7 });
          expect(page.items.length).toBeLessThanOrEqual(7);
          seen.push(...viewsOf(page).map((log) => log.id));
          cursor = page.nextCursor || undefined;
        } while (cursor);
        expect(new Set(seen).size).toBe(total);
        expect(seen).toHaveLength(total);
      }
    });

    it('returns 25 rows by default, newest first', async () => {
      const page = await listLogs({ companyId: fixture.COMPANY_A });
      expect(page.items).toHaveLength(25);
      const dates = page.items.map((log) => +new Date(log.createdAt));
      expect([...dates].sort((a, b) => b - a)).toEqual(dates);
    });

    it('refuses a forged cursor and a page size out of bounds', async () => {
      await expect(
        listLogs({
          companyId: fixture.COMPANY_A,
          cursor: Buffer.from('{"$gt":""}').toString('base64'),
        })
      ).rejects.toMatchObject({ status: 400 });
      await expect(
        listLogs({ companyId: fixture.COMPANY_A, limit: 101 })
      ).rejects.toMatchObject({ status: 400 });
    });
  });
});

describe('what a log shows of a response', () => {
  let logView;

  beforeAll(() => {
    ({
      logView,
    } = require('../../../packages/server/activity/activity.logs.js'));
  });

  it.each([
    ['a bearer token', 'failed with Bearer abc.DEF-123_xyz done'],
    ['a json secret', '{"password":"hunter2-value","ok":1}'],
    ['a client secret', 'client_secret=hunter2-value&grant=x'],
    ['an api key', '{"apiKey": "hunter2-value"}'],
    ['an xml secret', '<token>hunter2-value</token>'],
    ['an authorization header', 'Authorization: Bearer abc.DEF-123_xyz'],
    ['a cookie header', 'Cookie: sid=hunter2-value; other=hunter2-two'],
    ['a single-quoted pair', "{'password': 'hunter2-value'}"],
    ['a value with an escaped quote', '{"password":"ab\\"hunter2-value"}'],
    ['a key in free text', 'Invalid key sk_live_' + 'A1b2C3d4'.repeat(5)],
    ['a private key field', '{"private_key":"hunter2-value"}'],
  ])('hides %s', (_name, response) => {
    const { body } = logView({ _id: 'x', responseStatus: 401, response });
    expect(body).not.toMatch(/abc\.DEF|hunter2/);
    expect(body).toContain('[hidden]');
  });

  it('stays fast on a body made to make the patterns backtrack', () => {
    const started = Date.now();
    for (let i = 0; i < 100; i++) {
      logView({ _id: 'x', responseStatus: 500, response: 'token'.repeat(300) });
    }
    expect(Date.now() - started).toBeLessThan(500);
  });

  it('keeps an ordinary error message readable', () => {
    const { body } = logView({
      _id: 'x',
      responseStatus: 500,
      response: '{"message":"Campaign not found","code":404}',
    });
    expect(body).toBe('{"message":"Campaign not found","code":404}');
  });

  it('holds a missing response as an empty body', () => {
    expect(logView({ _id: 'x', responseStatus: 500 }).body).toBe('');
  });
});
