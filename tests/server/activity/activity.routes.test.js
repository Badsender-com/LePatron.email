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
  logUserIdsOf: jest.fn(),
  getPlatformSummary: jest.fn(),
  listCompanyUsers: jest.fn(),
  refreshRollups: jest.fn(),
}));
// The Platform view's functions live in their own service: the mock hands over
// the same mocks, so that `service` below holds every function a route calls.
jest.mock('../../../packages/server/activity/activity.platform.service', () => {
  const service = jest.requireMock(
    '../../../packages/server/activity/activity.service'
  );
  return {
    getPlatformSummary: service.getPlatformSummary,
    listCompanyUsers: service.listCompanyUsers,
    refreshRollups: service.refreshRollups,
  };
});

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

  describe('a super admin who names no company', () => {
    it('reads no company view, not even the selected company: the page does not use it (ADR 0030)', async () => {
      const superAdmin = {
        ...requestUserOf(SUPER_ADMIN),
        selectedGroup: { id: COMPANY_B },
      };
      const res = await request(appAs(superAdmin)).get(
        '/api/activity/company/summary'
      );
      expect(res.status).toBe(400);
      expect(service.getCompanySummary).not.toHaveBeenCalled();
    });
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

    it('runs one recomputation at a time: concurrent requests share it', async () => {
      let finish;
      service.refreshRollups.mockReturnValue(
        new Promise((resolve) => {
          finish = resolve;
        })
      );
      const app = appAs(requestUserOf(SUPER_ADMIN));
      const first = request(app)
        .post(URL)
        .then((res) => res);
      const second = request(app)
        .post(URL)
        .then((res) => res);
      await new Promise((resolve) => setTimeout(resolve, 50));
      finish({ computedAt: new Date() });
      const [a, b] = await Promise.all([first, second]);
      expect([a.status, b.status]).toEqual([200, 200]);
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

  // The period of a request is a range of Paris months, `from` and `to`
  // included (ADR 0030, ticket #1652 follow-up).
  describe('the period of the summary', () => {
    const {
      monthOf,
      addMonths,
    } = require('../../../packages/shared/activity/period.js');
    const current = monthOf(new Date());
    const URL = '/api/activity/company/summary';
    const asAdmin = () => request(appAs(requestUserOf(GROUP_ADMIN)));

    it('is the current month when none is named', async () => {
      service.getCompanySummary.mockResolvedValue({ months: [] });
      await asAdmin().get(URL);
      expect(service.getCompanySummary).toHaveBeenCalledWith(
        expect.objectContaining({ from: current, to: current })
      );
    });

    it('passes the range named, ends included, across a year end', async () => {
      service.getCompanySummary.mockResolvedValue({ months: [] });
      const res = await asAdmin().get(`${URL}?from=2025-11&to=2026-02`);
      expect(res.status).toBe(200);
      expect(service.getCompanySummary).toHaveBeenCalledWith(
        expect.objectContaining({ from: '2025-11', to: '2026-02' })
      );
    });

    it('takes a range of 240 months, and refuses 241', async () => {
      service.getCompanySummary.mockResolvedValue({ months: [] });
      const ok = await asAdmin().get(
        `${URL}?from=${addMonths(current, -239)}&to=${current}`
      );
      expect(ok.status).toBe(200);
      const tooLong = await asAdmin().get(
        `${URL}?from=${addMonths(current, -240)}&to=${current}`
      );
      expect(tooLong.status).toBe(400);
      expect(tooLong.body.message).toBe('ACTIVITY_PERIOD_TOO_LONG');
    });

    it.each([
      [
        'an inverted range',
        'from=2026-03&to=2026-01',
        'INVALID_ACTIVITY_PERIOD',
      ],
      [
        'a malformed month',
        'from=2026-13&to=2026-13',
        'INVALID_ACTIVITY_PERIOD',
      ],
      ['a month with no year', 'from=03&to=04', 'INVALID_ACTIVITY_PERIOD'],
      ['one bound alone', 'from=2026-01', 'INVALID_ACTIVITY_PERIOD'],
      ['an operator', 'from[$ne]=x&to=2026-01', 'INVALID_ACTIVITY_PERIOD'],
    ])('refuses %s', async (_name, query, code) => {
      const res = await asAdmin().get(`${URL}?${query}`);
      expect(res.status).toBe(400);
      expect(res.body.message).toBe(code);
      expect(service.getCompanySummary).not.toHaveBeenCalled();
    });

    it('refuses a range that reaches into the future', async () => {
      const res = await asAdmin().get(
        `${URL}?from=${current}&to=${addMonths(current, 1)}`
      );
      expect(res.status).toBe(400);
      expect(res.body.message).toBe('ACTIVITY_PERIOD_IN_THE_FUTURE');
    });

    it('no longer reads the number of months', async () => {
      service.getCompanySummary.mockResolvedValue({ months: [] });
      await asAdmin().get(`${URL}?months=6`);
      expect(service.getCompanySummary).toHaveBeenCalledWith(
        expect.objectContaining({ from: current, to: current })
      );
    });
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

    it("ignores a `withoutUser` parameter: the logs are always a company's", async () => {
      await request(appAs(requestUserOf(SUPER_ADMIN))).get(
        `${URL}?withoutUser=true&companyId=${COMPANY_A}`
      );
      expect(service.listLogs).toHaveBeenCalledWith({
        companyId: COMPANY_A,
        cursor: undefined,
        limit: 25,
      });
    });
  });

  it('sends the date of an export with the ESP exports, null when none was stored', async () => {
    service.listEspExports.mockResolvedValue({
      items: [
        {
          id: 'm3:0',
          mailingId: 'm3',
          espType: 'ACTITO',
          profile: 'Main',
          campaign: 'Spring',
          email: 'Mid March',
          createdAt: new Date('2026-03-10T09:00:00Z'),
          exportedAt: new Date('2026-03-12T14:00:00Z'),
        },
        {
          id: 'm3:1',
          mailingId: 'm3',
          espType: 'ACTITO',
          profile: 'Main',
          campaign: 'Summer',
          email: 'Mid March',
          createdAt: new Date('2026-03-10T09:00:00Z'),
          exportedAt: null,
        },
      ],
      nextCursor: null,
    });
    const res = await request(appAs(requestUserOf(GROUP_ADMIN))).get(
      '/api/activity/company/esp-exports'
    );
    const [first, second] = res.body.items;
    expect(first.createdAt).toBe('2026-03-10T09:00:00.000Z');
    expect(first.exportedAt).toBe('2026-03-12T14:00:00.000Z');
    expect(second.exportedAt).toBeNull();
  });

  it('keeps a page at 25 rows by default and at 100 at most', async () => {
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

  // A cursor that is a string but was not issued is the service's to refuse
  // (activity.service.test.js); the route refuses what is not a string.
  it('refuses a malformed month and a cursor that is not a string', async () => {
    const admin = appAs(requestUserOf(GROUP_ADMIN));
    expect(
      (await request(admin).get('/api/activity/company/emails?month=2026-13'))
        .status
    ).toBe(400);
    expect(
      (
        await request(admin).get(
          '/api/activity/company/emails?month=2026-03&cursor[$gt]=1'
        )
      ).status
    ).toBe(400);
    expect(service.listEmails).not.toHaveBeenCalled();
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
      `/api/activity/platform/summary?companyIds=${COMPANY_A}&status=inactive&from=2026-01&to=2026-06`
    );
    expect(service.getPlatformSummary).toHaveBeenCalledWith(
      expect.objectContaining({
        companyIds: [COMPANY_A],
        statuses: ['inactive'],
        from: '2026-01',
        to: '2026-06',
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

// Turned on by #1653 (CSV export of the lists). Same guards, same scope, same
// filters and same fields as the lists they export; the service is mocked, so
// a list is a chain of pages, as the service hands them over.
describe('the CSV exports of the Activity lists (#1653)', () => {
  const BOM = '﻿';
  const TEMPLATE = '507f1f77bcf86cd799439a21';
  const DISPOSITION = (name) =>
    new RegExp(`^attachment; filename="${name}-\\d{4}-\\d{2}-\\d{2}\\.csv"$`);

  const COMPANY_EXPORTS = [
    [
      '/api/activity/company/emails.csv?month=2026-03',
      'activity-emails-2026-03',
    ],
    ['/api/activity/company/custom-blocks.csv', 'activity-custom-blocks'],
    ['/api/activity/company/esp-exports.csv', 'activity-esp-exports'],
    ['/api/activity/company/logs.csv', 'activity-call-errors'],
  ];
  const PLATFORM_EXPORTS = [
    ['/api/activity/platform/summary.csv', 'activity-platform-companies'],
    [
      `/api/activity/platform/users.csv?companyId=${COMPANY_A}`,
      'activity-platform-users',
    ],
  ];
  const SERVICES = [
    'listEmails',
    'listCustomBlocks',
    'listEspExports',
    'listLogs',
    'logUserIdsOf',
    'getPlatformSummary',
    'listCompanyUsers',
  ];

  beforeAll(() => {
    service = require(SERVICE);
    ({
      activityRouter,
    } = require('../../../packages/server/activity/activity.routes.js'));
  });

  beforeEach(() => {
    jest.resetAllMocks();
    service.listEmails.mockResolvedValue({ items: [], nextCursor: null });
    service.listCustomBlocks.mockResolvedValue({ items: [], nextCursor: null });
    service.listEspExports.mockResolvedValue({ items: [], nextCursor: null });
    service.listLogs.mockResolvedValue({ items: [], nextCursor: null });
    service.logUserIdsOf.mockResolvedValue([]);
    service.getPlatformSummary.mockResolvedValue({ companies: [] });
    service.listCompanyUsers.mockResolvedValue({ items: [], nextCursor: null });
  });

  const readAnything = () =>
    SERVICES.some((name) => service[name].mock.calls.length > 0);

  describe.each([...COMPANY_EXPORTS, ...PLATFORM_EXPORTS])(
    'GET %s: the headers of a download',
    (url, name) => {
      it('answers a UTF-8 CSV to download, named after the list and the date, starting with the byte order mark', async () => {
        const named = url.includes('companyId=') || url.includes('platform');
        const res = await request(appAs(requestUserOf(SUPER_ADMIN))).get(
          named
            ? url
            : `${url}${url.includes('?') ? '&' : '?'}companyId=${COMPANY_A}`
        );
        expect(res.status).toBe(200);
        expect(res.headers['content-type']).toBe('text/csv; charset=utf-8');
        expect(res.headers['content-disposition']).toMatch(DISPOSITION(name));
        expect(res.headers['cache-control']).toBe('no-store');
        expect(res.text.charCodeAt(0)).toBe(0xfeff);
      });
    }
  );

  describe.each(COMPANY_EXPORTS)('GET %s', (url) => {
    const sep = url.includes('?') ? '&' : '?';

    it.each(ADMINS_OF_A_COMPANY)(
      'is open to the %s of the company',
      async (role) => {
        const res = await request(appAs(requestUserOf(role))).get(url);
        expect(res.status).toBe(200);
      }
    );

    it('is open to a super admin who names a company', async () => {
      const res = await request(appAs(requestUserOf(SUPER_ADMIN))).get(
        `${url}${sep}companyId=${COMPANY_B}`
      );
      expect(res.status).toBe(200);
      expect(
        JSON.stringify(SERVICES.flatMap((n) => service[n].mock.calls))
      ).toContain(COMPANY_B);
    });

    it.each(REFUSED_ROLES)(
      'is refused to a %s, and reads nothing',
      async (role) => {
        const res = await request(appAs(requestUserOf(role))).get(url);
        expect(res.status).toBe(403);
        expect(readAnything()).toBe(false);
      }
    );

    it('is refused to a signed-out visitor', async () => {
      const res = await request(appAs(undefined)).get(url);
      expect([401, 403]).toContain(res.status);
      expect(readAnything()).toBe(false);
    });

    it.each(ADMINS_OF_A_COMPANY)(
      'never exports another company for a %s: the company is the own one, whatever the query says',
      async (role) => {
        await request(appAs(requestUserOf(role))).get(
          `${url}${sep}companyId=${COMPANY_B}`
        );
        const calls = SERVICES.flatMap((n) => service[n].mock.calls);
        expect(calls.length).toBeGreaterThan(0);
        expect(JSON.stringify(calls)).toContain(COMPANY_A);
        expect(JSON.stringify(calls)).not.toContain(COMPANY_B);
      }
    );

    it('refuses a company id that is not a string or not an id, before reading anything', async () => {
      const bad = ['companyId[$ne]=x', 'companyId=not-an-id'];
      for (const query of bad) {
        const res = await request(appAs(requestUserOf(SUPER_ADMIN))).get(
          `${url}${sep}${query}`
        );
        expect(res.status).toBe(400);
      }
      expect(readAnything()).toBe(false);
    });
  });

  describe.each(PLATFORM_EXPORTS)('GET %s', (url) => {
    it('is open to a super admin', async () => {
      const res = await request(appAs(requestUserOf(SUPER_ADMIN))).get(url);
      expect(res.status).toBe(200);
    });

    it('is open to the bootstrap account', async () => {
      const res = await request(appAs(BOOTSTRAP_ACCOUNT)).get(url);
      expect(res.status).toBe(200);
    });

    it.each([...ADMINS_OF_A_COMPANY, ...REFUSED_ROLES])(
      'is refused to a %s, and reads nothing',
      async (role) => {
        const res = await request(appAs(requestUserOf(role))).get(url);
        expect(res.status).toBe(403);
        expect(readAnything()).toBe(false);
      }
    );
  });

  it('adds no capability: each export declares the one of the list it exports', () => {
    const {
      guardsOf,
    } = require('../../helpers/express-router.js').routeInspector(
      activityRouter
    );
    const capabilitiesOf = (path) =>
      guardsOf('get', path).flatMap(
        (guard) => guard.access?.capabilities || []
      );
    [
      '/company/emails.csv',
      '/company/custom-blocks.csv',
      '/company/esp-exports.csv',
      '/company/logs.csv',
    ].forEach((path) => {
      expect(capabilitiesOf(path)).toEqual(['activity.read']);
    });
    ['/platform/summary.csv', '/platform/users.csv'].forEach((path) => {
      expect(capabilitiesOf(path)).toEqual(['activity.read-platform']);
    });
  });

  describe('the same filters as the list', () => {
    it('exports the emails of the month and the template asked for', async () => {
      await request(appAs(requestUserOf(GROUP_ADMIN))).get(
        `/api/activity/company/emails.csv?month=2026-03&templateId=${TEMPLATE}`
      );
      expect(service.listEmails).toHaveBeenCalledWith(
        expect.objectContaining({
          companyId: COMPANY_A,
          month: '2026-03',
          templateId: TEMPLATE,
        })
      );
    });

    it('exports the custom blocks of the template asked for', async () => {
      await request(appAs(requestUserOf(GROUP_ADMIN))).get(
        `/api/activity/company/custom-blocks.csv?templateId=${TEMPLATE}`
      );
      expect(service.listCustomBlocks).toHaveBeenCalledWith(
        expect.objectContaining({ companyId: COMPANY_A, templateId: TEMPLATE })
      );
    });

    it.each([['', '?month=2026-3', '?month[$ne]=x']])(
      'refuses an export of emails with %s as the month',
      async (...queries) => {
        for (const query of queries) {
          const res = await request(appAs(requestUserOf(GROUP_ADMIN))).get(
            `/api/activity/company/emails.csv${query}`
          );
          expect(res.status).toBe(400);
        }
        expect(service.listEmails).not.toHaveBeenCalled();
      }
    );

    it.each(['templateId[$ne]=x', 'templateId=not-an-id'])(
      'refuses the template filter %s',
      async (query) => {
        const res = await request(appAs(requestUserOf(GROUP_ADMIN))).get(
          `/api/activity/company/custom-blocks.csv?${query}`
        );
        expect(res.status).toBe(400);
        expect(service.listCustomBlocks).not.toHaveBeenCalled();
      }
    );

    it("answers what the service answers when the template is not the company's, as a JSON error and no file", async () => {
      const createError = require('http-errors');
      service.listEmails.mockRejectedValue(
        new createError.NotFound('TEMPLATE_NOT_FOUND')
      );
      const res = await request(appAs(requestUserOf(GROUP_ADMIN))).get(
        `/api/activity/company/emails.csv?month=2026-03&templateId=${TEMPLATE}`
      );
      expect(res.status).toBe(404);
      expect(res.headers['content-type']).toMatch(/json/);
      expect(res.headers['content-disposition']).toBeUndefined();
      expect(res.body.message).toBe('TEMPLATE_NOT_FOUND');
    });

    it('passes the statuses, the companies and the period to the companies table, the period of the link of the page', async () => {
      await request(appAs(requestUserOf(SUPER_ADMIN))).get(
        `/api/activity/platform/summary.csv?status=active,demo&companyIds=${COMPANY_A}&from=2026-01&to=2026-06`
      );
      expect(service.getPlatformSummary).toHaveBeenCalledWith(
        expect.objectContaining({
          statuses: ['active', 'demo'],
          companyIds: [COMPANY_A],
          from: '2026-01',
          to: '2026-06',
        })
      );
    });

    it('refuses a period beyond the safety limit and a status a company cannot have', async () => {
      for (const query of ['from=2000-01&to=2026-06', 'status=everything']) {
        const res = await request(appAs(requestUserOf(SUPER_ADMIN))).get(
          `/api/activity/platform/summary.csv?${query}`
        );
        expect(res.status).toBe(400);
      }
      expect(service.getPlatformSummary).not.toHaveBeenCalled();
    });

    it('needs the company of the users list, and checks it is an id', async () => {
      for (const query of ['', '?companyId=not-an-id', '?companyId[$ne]=x']) {
        const res = await request(appAs(requestUserOf(SUPER_ADMIN))).get(
          `/api/activity/platform/users.csv${query}`
        );
        expect(res.status).toBe(400);
      }
      expect(service.listCompanyUsers).not.toHaveBeenCalled();
    });
  });

  describe('the same fields as the list', () => {
    const get = (user, url) => request(appAs(user)).get(url);

    it('exports the emails as the list shows them', async () => {
      service.listEmails.mockResolvedValue({
        items: [
          {
            id: 'e1',
            name: 'March news',
            author: 'Ada Admin',
            template: 'Newsletter',
            location: {
              workspace: 'Marketing',
              folder: 'Spring',
              subfolder: 'FR',
            },
            createdAt: new Date('2026-03-10T09:00:00Z'),
          },
          {
            id: 'e2',
            name: 'Plain',
            author: null,
            template: null,
            location: {},
            createdAt: new Date('2026-03-01T08:00:00Z'),
          },
        ],
        nextCursor: null,
      });
      const res = await get(
        requestUserOf(GROUP_ADMIN),
        '/api/activity/company/emails.csv?month=2026-03'
      );
      expect(res.text).toBe(
        `${BOM}name,author,template,workspace,folder,subfolder,created_at\r\n` +
          'March news,Ada Admin,Newsletter,Marketing,Spring,FR,2026-03-10T09:00:00.000Z\r\n' +
          'Plain,,,,,,2026-03-01T08:00:00.000Z\r\n'
      );
    });

    it('exports the custom blocks as the list shows them', async () => {
      service.listCustomBlocks.mockResolvedValue({
        items: [
          {
            id: 'b1',
            name: 'Hero, large',
            category: 'Headers',
            template: 'Newsletter',
            author: 'Ada Admin',
            createdAt: new Date('2026-02-02T10:00:00Z'),
          },
        ],
        nextCursor: null,
      });
      const res = await get(
        requestUserOf(GROUP_ADMIN),
        '/api/activity/company/custom-blocks.csv'
      );
      expect(res.text).toBe(
        `${BOM}name,description,template,author,created_at\r\n` +
          '"Hero, large",Headers,Newsletter,Ada Admin,2026-02-02T10:00:00.000Z\r\n'
      );
    });

    it('exports the ESP exports as the list shows them, with the creation date of the email and the date of the export', async () => {
      service.listEspExports.mockResolvedValue({
        items: [
          {
            id: 'm1:0',
            mailingId: 'm1',
            createdAt: new Date('2026-03-10T09:00:00Z'),
            exportedAt: new Date('2026-03-12T14:00:00Z'),
            author: 'Ada Admin',
            espType: 'ACTITO',
            profile: 'Main account',
            email: 'March news',
            template: 'Newsletter',
            campaign: '4521',
          },
          {
            id: 'm2:0',
            mailingId: 'm2',
            createdAt: new Date('2026-03-11T10:30:00Z'),
            exportedAt: null,
            author: null,
            espType: null,
            profile: null,
            email: '=HYPERLINK("http://example.test")',
            template: null,
            campaign: '+33 spring',
          },
        ],
        nextCursor: null,
      });
      const res = await get(
        requestUserOf(GROUP_ADMIN),
        '/api/activity/company/esp-exports.csv'
      );
      expect(res.text).toBe(
        `${BOM}created_at,exported_at,author,esp_type,profile,email,template,campaign_id\r\n` +
          '2026-03-10T09:00:00.000Z,2026-03-12T14:00:00.000Z,Ada Admin,ACTITO,Main account,March news,Newsletter,4521\r\n' +
          '2026-03-11T10:30:00.000Z,,,,,"\'=HYPERLINK(""http://example.test"")",,\'+33 spring\r\n'
      );
    });

    it('exports the status and the redacted body of a log, nothing of what is stored', async () => {
      service.listLogs.mockResolvedValue({
        items: [
          {
            _id: 'l1',
            status: 502,
            body: '{"error":"bad gateway"}',
            request: 'Authorization: Bearer abc123',
            Authorization: 'Bearer abc123',
            createdAt: new Date('2026-03-10T09:00:00Z'),
          },
        ],
        nextCursor: null,
      });
      const res = await get(
        requestUserOf(GROUP_ADMIN),
        '/api/activity/company/logs.csv'
      );
      expect(res.text).toBe(
        `${BOM}created_at,status,body\r\n` +
          '2026-03-10T09:00:00.000Z,502,"{""error"":""bad gateway""}"\r\n'
      );
      expect(res.text).not.toMatch(/abc123|Authorization/);
    });

    it('exports the companies table as the Platform view shows it', async () => {
      service.getPlatformSummary.mockResolvedValue({
        companies: [
          {
            id: COMPANY_A,
            name: 'Company A',
            status: 'active',
            emails: 12,
            customBlocks: 3,
            activeUsers: 5,
            templates: 7,
          },
          {
            id: COMPANY_B,
            name: 'Company, "B"',
            status: 'inactive',
            emails: 0,
            customBlocks: 0,
            activeUsers: 0,
            templates: 0,
          },
        ],
        totals: { emails: 12 },
        companyOptions: [{ id: COMPANY_A, name: 'Company A' }],
      });
      const res = await get(
        requestUserOf(SUPER_ADMIN),
        '/api/activity/platform/summary.csv'
      );
      expect(res.text).toBe(
        `${BOM}company,status,emails,custom_blocks,active_users,templates\r\n` +
          'Company A,active,12,3,5,7\r\n' +
          '"Company, ""B""",inactive,0,0,0,0\r\n'
      );
    });

    it('exports the users list as the Platform view shows it', async () => {
      service.listCompanyUsers.mockResolvedValue({
        items: [
          {
            id: 'u1',
            name: 'Ada Admin',
            role: 'group_admin',
            lastActivity: new Date('2026-03-10T09:00:00Z'),
            isDeactivated: false,
          },
          {
            id: 'u2',
            name: 'Bob',
            role: 'regular_user',
            lastActivity: null,
            isDeactivated: true,
          },
        ],
        nextCursor: null,
      });
      const res = await get(
        requestUserOf(SUPER_ADMIN),
        `/api/activity/platform/users.csv?companyId=${COMPANY_A}`
      );
      expect(res.text).toBe(
        `${BOM}name,role,last_activity,status\r\n` +
          'Ada Admin,group_admin,2026-03-10T09:00:00.000Z,active\r\n' +
          'Bob,regular_user,,deactivated\r\n'
      );
    });

    it('neutralizes a cell a user typed that a spreadsheet would run as a formula', async () => {
      service.listCustomBlocks.mockResolvedValue({
        items: [
          {
            id: 'b1',
            name: '=HYPERLINK("http://evil.example","click")',
            category: '+1',
            template: '@SUM(A1)',
            author: '-cmd',
            createdAt: new Date('2026-02-02T10:00:00Z'),
          },
        ],
        nextCursor: null,
      });
      const res = await get(
        requestUserOf(GROUP_ADMIN),
        '/api/activity/company/custom-blocks.csv'
      );
      const [, row] = res.text.split('\r\n');
      expect(row).toBe(
        '"\'=HYPERLINK(""http://evil.example"",""click"")",\'+1,\'@SUM(A1),\'-cmd,2026-02-02T10:00:00.000Z'
      );
    });
  });

  it('redacts and shortens a stored response a service would let through, as the list does', async () => {
    service.listLogs.mockResolvedValue({
      items: [
        {
          _id: 'l1',
          status: 200,
          response: `token=abc123 ${'x'.repeat(1000)}`,
          createdAt: new Date('2026-03-10T09:00:00Z'),
        },
      ],
      nextCursor: null,
    });
    const res = await request(appAs(requestUserOf(GROUP_ADMIN))).get(
      '/api/activity/company/logs.csv'
    );
    expect(res.text).not.toContain('abc123');
    expect(res.text.split('\r\n')[1].length).toBeLessThan(400);
  });

  describe('a list longer than a page', () => {
    it('walks the pages by cursor and exports every row, a hundred at a time', async () => {
      const row = (n) => ({
        id: `b${n}`,
        name: `Block ${n}`,
        category: null,
        template: null,
        author: null,
        createdAt: new Date('2026-02-02T10:00:00Z'),
      });
      service.listCustomBlocks
        .mockResolvedValueOnce({ items: [row(1), row(2)], nextCursor: 'c1' })
        .mockResolvedValueOnce({ items: [row(3)], nextCursor: 'c2' })
        .mockResolvedValueOnce({ items: [row(4)], nextCursor: null });
      const res = await request(appAs(requestUserOf(GROUP_ADMIN))).get(
        '/api/activity/company/custom-blocks.csv'
      );
      const lines = res.text.trimEnd().split('\r\n');
      expect(lines.slice(1).map((line) => line.split(',')[0])).toEqual([
        'Block 1',
        'Block 2',
        'Block 3',
        'Block 4',
      ]);
      expect(
        service.listCustomBlocks.mock.calls.map(([a]) => a.cursor)
      ).toEqual([undefined, 'c1', 'c2']);
      service.listCustomBlocks.mock.calls.forEach(([args]) => {
        expect(args.limit).toBe(100);
        expect(args.companyId).toBe(COMPANY_A);
      });
    });

    it('reads the users of the company once for a whole call log export, not once a page', async () => {
      const log = (n) => ({
        _id: `l${n}`,
        responseStatus: 502,
        response: 'bad gateway',
        createdAt: new Date('2026-03-10T09:00:00Z'),
      });
      service.logUserIdsOf.mockResolvedValue(['u1', 'u2']);
      service.listLogs
        .mockResolvedValueOnce({ items: [log(1)], nextCursor: 'c1' })
        .mockResolvedValueOnce({ items: [log(2)], nextCursor: 'c2' })
        .mockResolvedValueOnce({ items: [log(3)], nextCursor: null });
      const res = await request(appAs(requestUserOf(GROUP_ADMIN))).get(
        '/api/activity/company/logs.csv'
      );
      expect(res.text.trimEnd().split('\r\n')).toHaveLength(4);
      expect(service.logUserIdsOf).toHaveBeenCalledTimes(1);
      expect(service.logUserIdsOf).toHaveBeenCalledWith(COMPANY_A);
      expect(service.listLogs.mock.calls.map(([args]) => args)).toEqual([
        {
          companyId: COMPANY_A,
          userIds: ['u1', 'u2'],
          cursor: undefined,
          limit: 100,
        },
        {
          companyId: COMPANY_A,
          userIds: ['u1', 'u2'],
          cursor: 'c1',
          limit: 100,
        },
        {
          companyId: COMPANY_A,
          userIds: ['u1', 'u2'],
          cursor: 'c2',
          limit: 100,
        },
      ]);
    });

    it('does not read page two before the rows of page one went out', async () => {
      const seen = [];
      service.listCustomBlocks.mockImplementation(async ({ cursor }) => {
        seen.push(cursor);
        return cursor === undefined
          ? {
              items: [
                {
                  id: 'b1',
                  name: 'One',
                  createdAt: new Date('2026-02-02T10:00:00Z'),
                },
              ],
              nextCursor: 'c1',
            }
          : { items: [], nextCursor: null };
      });
      const res = await request(appAs(requestUserOf(GROUP_ADMIN))).get(
        '/api/activity/company/custom-blocks.csv'
      );
      expect(res.status).toBe(200);
      expect(seen).toEqual([undefined, 'c1']);
    });
  });

  it('exposes no write route: the exports are reads', () => {
    const writes = activityRouter.stack
      .filter((layer) => layer.route)
      .flatMap((layer) =>
        Object.keys(layer.route.methods).filter((method) => method !== 'get')
      );
    expect(writes).toEqual(['post']);
  });
});
