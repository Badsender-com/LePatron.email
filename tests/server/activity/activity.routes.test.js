'use strict';

/**
 * The HTTP routes of the Activity module (epic #1642, ADR 0030), the highest
 * seam: called for every role (the six roles and the bootstrap account),
 * asserting access, company scope and payload. The service layer is mocked,
 * the guards and the capabilities are the real ones.
 *
 * Mounted at /api/activity. Routes:
 *   GET  /company/summary      ?companyId&months      (activity.read)
 *   GET  /company/emails       ?companyId&month&cursor&limit
 *   GET  /company/custom-blocks ?companyId&templateId&cursor&limit
 *   GET  /company/esp-exports  ?companyId&cursor&limit
 *   GET  /company/logs         ?companyId&cursor&limit
 *   GET  /platform/summary     ?companyIds&status&months (activity.read-platform)
 *   GET  /platform/users       ?companyId             (activity.read-platform)
 *   POST /platform/rollups/refresh                    (activity.read-platform)
 */

const SERVICE = '../../../packages/server/activity/activity.service';

jest.mock('../../../packages/server/activity/activity.service', () => ({
  getCompanySummary: jest.fn(),
  listEmails: jest.fn(),
  listCustomBlocks: jest.fn(),
  listEspExports: jest.fn(),
  listLogs: jest.fn(),
  getPlatformSummary: jest.fn(),
  listCompanyUsers: jest.fn(),
  refreshRollups: jest.fn(),
}));

const express = require('express');
const request = require('../../helpers/local-request.js');
const {
  COMPANY_A,
  COMPANY_B,
  ROLES,
  requestUserOf,
  BOOTSTRAP_ACCOUNT,
} = require('../../helpers/activity-fixtures.js');

const {
  SUPER_ADMIN,
  GROUP_ADMIN_TECH,
  GROUP_ADMIN,
  REGULAR_USER,
  WRITER,
  REVIEWER,
} = ROLES;

const ADMINS_OF_A_COMPANY = [GROUP_ADMIN, GROUP_ADMIN_TECH];
const REFUSED_ROLES = [REGULAR_USER, WRITER, REVIEWER];

let service;
let activityRouter;

function appAs(user) {
  const app = express();
  app.use(express.json());
  app.use((req, _res, next) => {
    req.user = user;
    next();
  });
  app.use('/api/activity', activityRouter);
  app.use((err, _req, res, _next) => {
    res.status(err.status || 500).json({ message: err.message });
  });
  return app;
}

// Turned on by #1646 (company view tracer, the summary route), then #1648,
// #1649 and #1650 for their routes, #1651 for the refresh and #1652 for the
// platform ones.
describe('the Activity routes: who may call what', () => {
  beforeAll(() => {
    // Required here, not at the top: the module ships with #1646.
    service = require(SERVICE);
    ({
      activityRouter,
    } = require('../../../packages/server/activity/activity.routes.js'));
  });

  beforeEach(() => {
    jest.resetAllMocks();
    service.getCompanySummary.mockResolvedValue({ months: [] });
    service.listEmails.mockResolvedValue({ items: [], nextCursor: null });
    service.listCustomBlocks.mockResolvedValue({ items: [], nextCursor: null });
    service.listEspExports.mockResolvedValue({ items: [], nextCursor: null });
    service.listLogs.mockResolvedValue({ items: [], nextCursor: null });
    service.getPlatformSummary.mockResolvedValue({ companies: [] });
    service.listCompanyUsers.mockResolvedValue({ items: [] });
    service.refreshRollups.mockResolvedValue({ computedAt: new Date() });
  });

  const COMPANY_ROUTES = [
    '/api/activity/company/summary',
    '/api/activity/company/emails?month=2026-03',
    '/api/activity/company/custom-blocks',
    '/api/activity/company/esp-exports',
    '/api/activity/company/logs',
  ];
  const PLATFORM_ROUTES = [
    '/api/activity/platform/summary',
    '/api/activity/platform/users?companyId=' + COMPANY_A,
  ];

  describe.each(COMPANY_ROUTES)('GET %s', (url) => {
    it.each(ADMINS_OF_A_COMPANY)(
      'is open to the %s of the company',
      async (role) => {
        const res = await request(appAs(requestUserOf(role))).get(url);
        expect(res.status).toBe(200);
      }
    );

    it('is open to a super admin who names a company', async () => {
      const sep = url.includes('?') ? '&' : '?';
      const res = await request(appAs(requestUserOf(SUPER_ADMIN))).get(
        `${url}${sep}companyId=${COMPANY_B}`
      );
      expect(res.status).toBe(200);
    });

    it.each(REFUSED_ROLES)('is refused to a %s', async (role) => {
      const res = await request(appAs(requestUserOf(role))).get(url);
      expect(res.status).toBe(403);
    });

    it('is refused to a signed-out visitor', async () => {
      const res = await request(appAs(undefined)).get(url);
      expect([401, 403]).toContain(res.status);
    });
  });

  describe.each(COMPANY_ROUTES)('GET %s, company scope', (url) => {
    const sep = url.includes('?') ? '&' : '?';

    it.each(ADMINS_OF_A_COMPANY)(
      'never reads another company for a %s: the company is the own one, whatever the query says',
      async (role) => {
        await request(appAs(requestUserOf(role))).get(
          `${url}${sep}companyId=${COMPANY_B}`
        );
        const calls = Object.values(service)
          .filter((fn) => fn.mock)
          .flatMap((fn) => fn.mock.calls);
        expect(calls.length).toBe(1);
        expect(JSON.stringify(calls[0])).toContain(COMPANY_A);
        expect(JSON.stringify(calls[0])).not.toContain(COMPANY_B);
      }
    );

    it('refuses a company id that is not a string (no operator injection)', async () => {
      const res = await request(appAs(requestUserOf(SUPER_ADMIN))).get(
        `${url}${sep}companyId[$ne]=x`
      );
      expect(res.status).toBe(400);
      Object.values(service)
        .filter((fn) => fn.mock)
        .forEach((fn) => expect(fn).not.toHaveBeenCalled());
    });

    it('refuses a company id that is not an object id', async () => {
      const res = await request(appAs(requestUserOf(SUPER_ADMIN))).get(
        `${url}${sep}companyId=not-an-id`
      );
      expect(res.status).toBe(400);
    });
  });

  describe('the template filter of the summary (#1647)', () => {
    const TEMPLATE = '507f1f77bcf86cd799439a21';
    const summaryUrl = '/api/activity/company/summary';

    it('passes the template to the service', async () => {
      await request(appAs(requestUserOf(GROUP_ADMIN))).get(
        `${summaryUrl}?templateId=${TEMPLATE}`
      );
      expect(service.getCompanySummary).toHaveBeenCalledWith(
        expect.objectContaining({ templateId: TEMPLATE })
      );
    });

    it('reads every template when none is named', async () => {
      await request(appAs(requestUserOf(GROUP_ADMIN))).get(summaryUrl);
      expect(service.getCompanySummary.mock.calls[0][0].templateId).toBe(
        undefined
      );
    });

    it("answers what the service answers when the template is not the company's, nothing more", async () => {
      const createError = require('http-errors');
      service.getCompanySummary.mockRejectedValue(
        new createError.NotFound('TEMPLATE_NOT_FOUND')
      );
      const res = await request(appAs(requestUserOf(GROUP_ADMIN))).get(
        `${summaryUrl}?templateId=${TEMPLATE}`
      );
      expect(res.status).toBe(404);
      expect(res.body.message).toBe('TEMPLATE_NOT_FOUND');
    });

    it.each(['templateId[$ne]=x', 'templateId=not-an-id'])(
      'refuses a template that is not an object id (%s)',
      async (query) => {
        const res = await request(appAs(requestUserOf(GROUP_ADMIN))).get(
          `${summaryUrl}?${query}`
        );
        expect(res.status).toBe(400);
        expect(service.getCompanySummary).not.toHaveBeenCalled();
      }
    );
  });

  describe('the bootstrap account', () => {
    it('opens the platform view (#1652)', async () => {
      const res = await request(appAs(BOOTSTRAP_ACCOUNT)).get(
        '/api/activity/platform/summary'
      );
      expect(res.status).toBe(200);
    });

    it('reads no company view without naming a company: it has none of its own', async () => {
      const res = await request(appAs(BOOTSTRAP_ACCOUNT)).get(
        '/api/activity/company/summary'
      );
      expect(res.status).toBe(400);
    });
  });

  describe.each(PLATFORM_ROUTES)('GET %s (#1652)', (url) => {
    it('is open to a super admin', async () => {
      const res = await request(appAs(requestUserOf(SUPER_ADMIN))).get(url);
      expect(res.status).toBe(200);
    });

    it.each([...ADMINS_OF_A_COMPANY, ...REFUSED_ROLES])(
      'is refused to a %s',
      async (role) => {
        const res = await request(appAs(requestUserOf(role))).get(url);
        expect(res.status).toBe(403);
        expect(service.getPlatformSummary).not.toHaveBeenCalled();
        expect(service.listCompanyUsers).not.toHaveBeenCalled();
      }
    );
  });

  describe('POST /api/activity/platform/rollups/refresh (#1651)', () => {
    const URL = '/api/activity/platform/rollups/refresh';

    it('refreshes the rollups for a super admin and answers when they were computed', async () => {
      const res = await request(appAs(requestUserOf(SUPER_ADMIN))).post(URL);
      expect(res.status).toBe(200);
      expect(res.body.computedAt).toBeDefined();
      expect(service.refreshRollups).toHaveBeenCalledTimes(1);
    });

    it('is open to the bootstrap account', async () => {
      const res = await request(appAs(BOOTSTRAP_ACCOUNT)).post(URL);
      expect(res.status).toBe(200);
    });

    it.each([...ADMINS_OF_A_COMPANY, ...REFUSED_ROLES])(
      'is refused to a %s, and computes nothing',
      async (role) => {
        const res = await request(appAs(requestUserOf(role))).post(URL);
        expect(res.status).toBe(403);
        expect(service.refreshRollups).not.toHaveBeenCalled();
      }
    );

    it('declares its capability, so the write-route walk covers it', () => {
      const {
        guardsOf,
      } = require('../../helpers/express-router.js').routeInspector(
        activityRouter
      );
      const capabilities = guardsOf(
        'post',
        '/platform/rollups/refresh'
      ).flatMap((guard) => guard.access?.capabilities || []);
      expect(capabilities).toEqual(['activity.read-platform']);
    });
  });

  it('exposes no write route besides the refresh (#1651)', () => {
    const writes = activityRouter.stack
      .filter((layer) => layer.route)
      .flatMap((layer) =>
        Object.keys(layer.route.methods)
          .filter((method) => method !== 'get')
          .map((method) => `${method.toUpperCase()} ${layer.route.path}`)
      );
    expect(writes).toEqual(['POST /platform/rollups/refresh']);
  });
});

// Turned on by #1646 (summary payload), #1648 (emails), #1649 (blocks and
// exports), #1650 (logs), #1652 (platform users).
describe('the Activity routes: what a response holds', () => {
  beforeAll(() => {
    service = require(SERVICE);
    ({
      activityRouter,
    } = require('../../../packages/server/activity/activity.routes.js'));
  });

  beforeEach(() => jest.resetAllMocks());

  it('passes the period, capped at 24 months, to the summary', async () => {
    service.getCompanySummary.mockResolvedValue({ months: [] });
    const res = await request(appAs(requestUserOf(GROUP_ADMIN))).get(
      '/api/activity/company/summary?months=36'
    );
    expect(res.status).toBe(400);
  });

  it('answers the summary for a period of 12 months by default', async () => {
    service.getCompanySummary.mockResolvedValue({ months: [] });
    await request(appAs(requestUserOf(GROUP_ADMIN))).get(
      '/api/activity/company/summary'
    );
    expect(service.getCompanySummary).toHaveBeenCalledWith(
      expect.objectContaining({ companyId: COMPANY_A, months: 12 })
    );
  });

  describe('the emails of a month (#1648)', () => {
    const URL = '/api/activity/company/emails';

    it('passes the company, the month, the template, the cursor and the page size', async () => {
      const TEMPLATE = '507f1f77bcf86cd799439a21';
      service.listEmails.mockResolvedValue({ items: [], nextCursor: null });
      await request(appAs(requestUserOf(GROUP_ADMIN))).get(
        `${URL}?month=2026-03&templateId=${TEMPLATE}&cursor=abc&limit=10`
      );
      expect(service.listEmails).toHaveBeenCalledWith({
        companyId: COMPANY_A,
        month: '2026-03',
        templateId: TEMPLATE,
        cursor: 'abc',
        limit: 10,
      });
    });

    it('asks for no more than the default page when no size is sent', async () => {
      service.listEmails.mockResolvedValue({ items: [], nextCursor: null });
      await request(appAs(requestUserOf(GROUP_ADMIN))).get(
        `${URL}?month=2026-03`
      );
      expect(service.listEmails.mock.calls[0][0].limit).toBe(25);
    });

    it.each([
      '',
      '?month=2026-3',
      '?month[$ne]=x',
      '?month=2026-03&limit=abc',
      '?month=2026-03&limit=10.5',
      '?month=2026-03&limit[$gt]=1',
      '?month=2026-03&cursor[$ne]=x',
      '?month=2026-03&templateId[$ne]=x',
      '?month=2026-03&templateId=not-an-id',
    ])('refuses %s without reading anything', async (query) => {
      const res = await request(appAs(requestUserOf(GROUP_ADMIN))).get(
        `${URL}${query}`
      );
      expect(res.status).toBe(400);
      expect(service.listEmails).not.toHaveBeenCalled();
    });

    it("answers what the service answers when the template is not the company's, nothing more", async () => {
      const createError = require('http-errors');
      service.listEmails.mockRejectedValue(
        new createError.NotFound('TEMPLATE_NOT_FOUND')
      );
      const res = await request(appAs(requestUserOf(GROUP_ADMIN))).get(
        `${URL}?month=2026-03&templateId=507f1f77bcf86cd799439b21`
      );
      expect(res.status).toBe(404);
      expect(res.body.message).toBe('TEMPLATE_NOT_FOUND');
    });

    it('sends the page the service builds, with its cursor', async () => {
      service.listEmails.mockResolvedValue({
        items: [{ id: 'e1', name: 'March news' }],
        nextCursor: 'next',
      });
      const res = await request(appAs(requestUserOf(GROUP_ADMIN))).get(
        `${URL}?month=2026-03`
      );
      expect(res.body).toEqual({
        items: [{ id: 'e1', name: 'March news' }],
        nextCursor: 'next',
      });
    });
  });

  describe('the custom blocks (#1649)', () => {
    const URL = '/api/activity/company/custom-blocks';

    beforeEach(() =>
      service.listCustomBlocks.mockResolvedValue({
        items: [],
        nextCursor: null,
      })
    );

    it('passes the company, the template, the cursor and the page size', async () => {
      const TEMPLATE = '507f1f77bcf86cd799439a21';
      await request(appAs(requestUserOf(GROUP_ADMIN))).get(
        `${URL}?templateId=${TEMPLATE}&cursor=abc&limit=10`
      );
      expect(service.listCustomBlocks).toHaveBeenCalledWith({
        companyId: COMPANY_A,
        templateId: TEMPLATE,
        cursor: 'abc',
        limit: 10,
      });
    });

    it('reads the company of the admin, whatever the query names', async () => {
      await request(appAs(requestUserOf(GROUP_ADMIN))).get(
        `${URL}?companyId=${COMPANY_B}`
      );
      expect(service.listCustomBlocks.mock.calls[0][0].companyId).toBe(
        COMPANY_A
      );
    });

    it('asks for the default page when no size is sent', async () => {
      await request(appAs(requestUserOf(GROUP_ADMIN))).get(URL);
      expect(service.listCustomBlocks.mock.calls[0][0].limit).toBe(25);
    });

    it.each([
      '?limit=abc',
      '?limit[$gt]=1',
      '?cursor[$ne]=x',
      '?templateId[$ne]=x',
      '?templateId=not-an-id',
    ])('refuses %s without reading anything', async (query) => {
      const res = await request(appAs(requestUserOf(GROUP_ADMIN))).get(
        `${URL}${query}`
      );
      expect(res.status).toBe(400);
      expect(service.listCustomBlocks).not.toHaveBeenCalled();
    });

    it("answers what the service answers when the template is not the company's", async () => {
      const createError = require('http-errors');
      service.listCustomBlocks.mockRejectedValue(
        new createError.NotFound('TEMPLATE_NOT_FOUND')
      );
      const res = await request(appAs(requestUserOf(GROUP_ADMIN))).get(
        `${URL}?templateId=507f1f77bcf86cd799439b21`
      );
      expect(res.status).toBe(404);
      expect(res.body.message).toBe('TEMPLATE_NOT_FOUND');
    });

    it('sends the page the service builds, with its cursor', async () => {
      service.listCustomBlocks.mockResolvedValue({
        items: [{ id: 'b1', name: 'Hero' }],
        nextCursor: 'next',
      });
      const res = await request(appAs(requestUserOf(GROUP_ADMIN))).get(URL);
      expect(res.body).toEqual({
        items: [{ id: 'b1', name: 'Hero' }],
        nextCursor: 'next',
      });
    });
  });

  describe('the ESP exports (#1649)', () => {
    const URL = '/api/activity/company/esp-exports';

    beforeEach(() =>
      service.listEspExports.mockResolvedValue({ items: [], nextCursor: null })
    );

    it('passes the company, the cursor and the page size, and no template', async () => {
      await request(appAs(requestUserOf(GROUP_ADMIN))).get(
        `${URL}?cursor=abc&limit=10&templateId=507f1f77bcf86cd799439a21`
      );
      expect(service.listEspExports).toHaveBeenCalledWith({
        companyId: COMPANY_A,
        cursor: 'abc',
        limit: 10,
      });
    });

    it('reads the company of the admin, whatever the query names', async () => {
      await request(appAs(requestUserOf(GROUP_ADMIN))).get(
        `${URL}?companyId=${COMPANY_B}`
      );
      expect(service.listEspExports.mock.calls[0][0].companyId).toBe(COMPANY_A);
    });

    it.each(['?limit=abc', '?limit[$gt]=1', '?cursor[$ne]=x'])(
      'refuses %s without reading anything',
      async (query) => {
        const res = await request(appAs(requestUserOf(GROUP_ADMIN))).get(
          `${URL}${query}`
        );
        expect(res.status).toBe(400);
        expect(service.listEspExports).not.toHaveBeenCalled();
      }
    );

    it('sends the page the service builds, with its cursor', async () => {
      service.listEspExports.mockResolvedValue({
        items: [{ id: 'e1:0', email: 'March news' }],
        nextCursor: 'next',
      });
      const res = await request(appAs(requestUserOf(GROUP_ADMIN))).get(URL);
      expect(res.body).toEqual({
        items: [{ id: 'e1:0', email: 'March news' }],
        nextCursor: 'next',
      });
    });
  });

  it('sends a log as a status and a truncated body, never the raw response', async () => {
    // The service hands over what the model holds; the route sends the
    // status and a truncated body only.
    service.listLogs.mockResolvedValue({
      items: [
        {
          id: 'l1',
          response: 'x'.repeat(5000) + 'SECRET-PROVIDER-TOKEN',
          status: 200,
          query: 'POST /v1/campaigns',
          createdAt: new Date('2026-03-10T09:00:00Z'),
        },
      ],
      nextCursor: null,
    });
    const res = await request(appAs(requestUserOf(GROUP_ADMIN))).get(
      '/api/activity/company/logs'
    );
    expect(res.status).toBe(200);
    const [log] = res.body.items;
    expect(log.status).toBe(200);
    expect(log.body.length).toBeLessThanOrEqual(256);
    expect(log).not.toHaveProperty('response');
    expect(log).not.toHaveProperty('query');
    expect(JSON.stringify(res.body)).not.toContain('SECRET-PROVIDER-TOKEN');
    expect(JSON.stringify(res.body)).not.toContain('POST /v1/campaigns');
  });

  describe('the logs of a company (#1650)', () => {
    const URL = '/api/activity/company/logs';

    beforeEach(() => {
      service.listLogs.mockResolvedValue({ items: [], nextCursor: null });
    });

    it('reads the company of the admin, with the page the client asked for', async () => {
      await request(appAs(requestUserOf(GROUP_ADMIN))).get(
        `${URL}?limit=10&cursor=abc`
      );
      expect(service.listLogs).toHaveBeenCalledWith({
        companyId: COMPANY_A,
        cursor: 'abc',
        limit: 10,
      });
    });

    it.each([
      ['limit=abc', 'a page size that is not a number'],
      ['limit[$gt]=1', 'a page size that is an object'],
      ['cursor[$ne]=x', 'a cursor that is an object'],
    ])('refuses %s (%s)', async (query) => {
      const res = await request(appAs(requestUserOf(GROUP_ADMIN))).get(
        `${URL}?${query}`
      );
      expect(res.status).toBe(400);
      expect(service.listLogs).not.toHaveBeenCalled();
    });

    describe('the logs without a user, written by the bootstrap account', () => {
      it.each([...ADMINS_OF_A_COMPANY, ...REFUSED_ROLES])(
        'are refused to a %s, and nothing is read',
        async (role) => {
          const res = await request(appAs(requestUserOf(role))).get(
            `${URL}?withoutUser=true`
          );
          expect(res.status).toBe(403);
          expect(service.listLogs).not.toHaveBeenCalled();
        }
      );

      it.each([
        ['a super admin', () => requestUserOf(SUPER_ADMIN)],
        ['the bootstrap account', () => BOOTSTRAP_ACCOUNT],
      ])('are read by %s, with no company', async (_name, user) => {
        const res = await request(appAs(user())).get(
          `${URL}?withoutUser=true&companyId=${COMPANY_B}`
        );
        expect(res.status).toBe(200);
        expect(service.listLogs).toHaveBeenCalledWith({
          withoutUser: true,
          cursor: undefined,
          limit: 25,
        });
      });

      it.each(['withoutUser=yes', 'withoutUser[$ne]=1', 'withoutUser=false'])(
        'refuse the value %s: only `true` asks for them',
        async (query) => {
          const res = await request(appAs(requestUserOf(SUPER_ADMIN))).get(
            `${URL}?${query}&companyId=${COMPANY_A}`
          );
          // `false` is the usual company read, the others are malformed.
          expect(res.status).toBe(query.endsWith('false') ? 200 : 400);
          if (query.endsWith('false')) {
            expect(service.listLogs).toHaveBeenCalledWith(
              expect.objectContaining({ companyId: COMPANY_A })
            );
          }
        }
      );
    });
  });

  it.skip('sends no export date with the ESP exports', async () => {
    service.listEspExports.mockResolvedValue({
      items: [
        {
          id: 'm3:0',
          mailingId: 'm3',
          espType: 'ACTITO',
          profile: 'Main',
          campaign: 'Spring',
          email: 'Mid March',
          createdMonth: '2026-03',
        },
      ],
      nextCursor: null,
    });
    const res = await request(appAs(requestUserOf(GROUP_ADMIN))).get(
      '/api/activity/company/esp-exports'
    );
    const [row] = res.body.items;
    expect(row).not.toHaveProperty('exportedAt');
    expect(row).not.toHaveProperty('exportDate');
    expect(row.createdMonth).toBe('2026-03');
  });

  it.skip('keeps a page at 25 rows by default and at 100 at most', async () => {
    service.listEmails.mockResolvedValue({ items: [], nextCursor: null });
    await request(appAs(requestUserOf(GROUP_ADMIN))).get(
      '/api/activity/company/emails?month=2026-03'
    );
    expect(service.listEmails).toHaveBeenLastCalledWith(
      expect.objectContaining({ limit: 25 })
    );
    const res = await request(appAs(requestUserOf(GROUP_ADMIN))).get(
      '/api/activity/company/emails?month=2026-03&limit=5000'
    );
    expect(res.status).toBe(400);
  });

  it.skip('refuses a malformed month and a malformed cursor', async () => {
    const admin = appAs(requestUserOf(GROUP_ADMIN));
    expect(
      (await request(admin).get('/api/activity/company/emails?month=2026-13'))
        .status
    ).toBe(400);
    expect(
      (
        await request(admin).get(
          '/api/activity/company/emails?month=2026-03&cursor=%7B%22$gt%22:1%7D'
        )
      ).status
    ).toBe(400);
  });

  it('sends the users of a company, with role, last activity and deactivation, to a super admin only', async () => {
    service.listCompanyUsers.mockResolvedValue({
      items: [
        {
          id: 'u1',
          name: 'A user',
          role: 'company_admin',
          lastActivity: new Date('2026-03-09T08:00:00Z'),
          isDeactivated: false,
        },
      ],
    });
    const res = await request(appAs(requestUserOf(SUPER_ADMIN))).get(
      `/api/activity/platform/users?companyId=${COMPANY_A}`
    );
    expect(Object.keys(res.body.items[0]).sort()).toEqual(
      ['id', 'isDeactivated', 'lastActivity', 'name', 'role'].sort()
    );
  });

  it('passes the platform filters to the summary: companies, status, period', async () => {
    service.getPlatformSummary.mockResolvedValue({ companies: [] });
    await request(appAs(requestUserOf(SUPER_ADMIN))).get(
      `/api/activity/platform/summary?companyIds=${COMPANY_A}&status=inactive&months=6`
    );
    expect(service.getPlatformSummary).toHaveBeenCalledWith(
      expect.objectContaining({
        companyIds: [COMPANY_A],
        statuses: ['inactive'],
        months: 6,
      })
    );
  });

  it('shows the active companies alone by default, demo ones included only when asked', async () => {
    service.getPlatformSummary.mockResolvedValue({ companies: [] });
    await request(appAs(requestUserOf(SUPER_ADMIN))).get(
      '/api/activity/platform/summary'
    );
    expect(service.getPlatformSummary).toHaveBeenCalledWith(
      expect.objectContaining({ statuses: ['active'] })
    );
  });

  it.each([
    ['status=active,demo', ['active', 'demo']],
    ['status=demo&status=inactive', ['demo', 'inactive']],
    ['status=', ['active']],
    ['status=,', ['active']],
  ])('reads the statuses of %s as a list', async (query, expected) => {
    await request(appAs(requestUserOf(SUPER_ADMIN))).get(
      `/api/activity/platform/summary?${query}`
    );
    expect(service.getPlatformSummary).toHaveBeenCalledWith(
      expect.objectContaining({ statuses: expected })
    );
  });

  it.each(['status=all', 'status=active,everything', 'status[$ne]=x'])(
    'refuses the status filter %s: only the statuses a company can have',
    async (query) => {
      const res = await request(appAs(requestUserOf(SUPER_ADMIN))).get(
        `/api/activity/platform/summary?${query}`
      );
      expect(res.status).toBe(400);
      expect(service.getPlatformSummary).not.toHaveBeenCalled();
    }
  );
});
