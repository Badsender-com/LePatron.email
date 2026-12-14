/**
 * @jest-environment ./tests/helpers/node-globals-environment.js
 */
'use strict';

// list_usage_reports reads the reports a page at a time (ADR 0036), the
// latest first, as list_retex and list_mailings do.

const harness = require('../../helpers/mcp-harness');
const f = require('../../helpers/mcp-fixtures');
const {
  MS_PER_MINUTE,
  listed,
} = require('../../helpers/mcp-usage-report-fixtures');

const COUNT = 201;

describe('list_usage_reports, a page at a time', () => {
  afterEach(() => harness.disconnect());

  beforeEach(() =>
    harness.seed({
      ...f.SEED,
      usageReports: Array.from({ length: COUNT }, (_, n) => ({
        _id: (0x7000000000 + n).toString(16).padStart(24, '0'),
        _company: f.CLIENT_GROUP,
        _user: f.FRANK,
        clientId: 'claude',
        connectionId: `grant-${n}`,
        tool: 'none',
        kind: 'missing_tool',
        day: '2026-12-01',
        intent: `Intent ${n}`,
        happened: `Happened ${n}`,
        status: 'open',
        createdAt: new Date(Date.now() - (n + 1) * MS_PER_MINUTE),
      })),
    })
  );

  it('reads twenty by default, the latest first, and says there are more', async () => {
    const page = await listed();

    expect(page).toMatchObject({
      page: 1,
      pageSize: 20,
      total: COUNT,
      hasMore: true,
    });
    expect(page.reports).toHaveLength(20);
    expect(page.reports[0].intent).toMatch(/"Intent 0"$/);
  });

  it('reads every report once, page after page', async () => {
    const pages = [];
    for (let page = 1; page <= 5; page += 1) {
      // eslint-disable-next-line no-await-in-loop
      pages.push(await listed({ page, pageSize: 50 }));
    }

    const ids = pages.flatMap((p) => p.reports.map((r) => r.reportId));
    expect(new Set(ids).size).toBe(COUNT);
    expect(pages[4]).toMatchObject({ hasMore: false, total: COUNT });
    expect(pages[4].reports).toHaveLength(1);
  });

  it('refuses a page of more than fifty', async () => {
    expect((await listed({ pageSize: 51 })).error).toMatch(/pageSize/);
  });
});
