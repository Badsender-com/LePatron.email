/**
 * @jest-environment ./tests/helpers/node-globals-environment.js
 */
'use strict';

// What the call log shows beside the usage reports (ADR 0036): the refusals
// of the period by tool and code, and the calls retried right after one,
// counted at reading time, without the model saying anything.

const harness = require('../../helpers/mcp-harness');
const f = require('../../helpers/mcp-fixtures');
const {
  failuresOf,
  retriesOf,
  MAX_CALLS_READ,
} = require('../../../packages/server/mcp/mcp-usage-signals.js');
const {
  MS_PER_MINUTE,
  MS_PER_DAY,
  listed,
  asConsultant,
} = require('../../helpers/mcp-usage-report-fixtures');

// Refusals and retries counted from the call log (#1791)
describe('list_usage_reports, what the call log shows', () => {
  afterEach(() => harness.disconnect());

  const T0 = Date.now() - 2 * MS_PER_DAY;
  const at = (minutes) => new Date(T0 + minutes * MS_PER_MINUTE);
  const logOf = (fields) => ({
    _user: f.FRANK,
    _company: f.CLIENT_GROUP,
    clientId: 'claude',
    method: 'tools/call',
    objectIds: [],
    durationMs: 12,
    code: null,
    ...fields,
  });

  beforeEach(() =>
    harness.seed({
      ...f.SEED,
      callLogs: [
        // Refused, then called again a minute later: a retry.
        logOf({
          name: 'compare_versions',
          outcome: 'error',
          code: 'NOT_FOUND',
          createdAt: at(0),
        }),
        logOf({ name: 'compare_versions', outcome: 'ok', createdAt: at(1) }),
        // Refused, then called again ten minutes later: no retry.
        logOf({
          name: 'compare_versions',
          outcome: 'error',
          code: 'NOT_FOUND',
          createdAt: at(20),
        }),
        logOf({ name: 'compare_versions', outcome: 'ok', createdAt: at(30) }),
        // Refused, then the same tool from another application: no retry.
        logOf({
          name: 'list_mailings',
          outcome: 'error',
          code: 'PERIOD_BACKWARDS',
          createdAt: at(40),
        }),
        logOf({
          name: 'list_mailings',
          outcome: 'ok',
          clientId: 'chatgpt',
          createdAt: at(41),
        }),
        // Refused, then another tool: no retry.
        logOf({
          name: 'fetch',
          outcome: 'error',
          code: 'UNCODED',
          createdAt: at(50),
        }),
        logOf({ name: 'search', outcome: 'ok', createdAt: at(51) }),
        // Logged before the calls had a code: told apart from a refusal
        // with no code of its own.
        {
          ...logOf({ name: 'search', outcome: 'error', createdAt: at(60) }),
          code: undefined,
        },
        // Long before the period.
        logOf({
          name: 'fetch',
          outcome: 'error',
          code: 'NOT_FOUND',
          createdAt: new Date(Date.now() - 40 * MS_PER_DAY),
        }),
      ],
    })
  );

  it('counts the refusals of the period by tool and code', async () => {
    const { refusals } = await listed();

    expect(refusals).toEqual(
      expect.arrayContaining([
        { tool: 'compare_versions', code: 'NOT_FOUND', count: 2 },
        { tool: 'list_mailings', code: 'PERIOD_BACKWARDS', count: 1 },
        { tool: 'fetch', code: 'UNCODED', count: 1 },
        { tool: 'search', code: 'NOT_LOGGED', count: 1 },
      ])
    );
    expect(refusals).toHaveLength(4);
  });

  it('counts a call of the same tool by the same user and application within two minutes of a refusal as a retry', async () => {
    const { retries } = await listed();

    expect(retries).toEqual([{ tool: 'compare_versions', count: 1 }]);
  });

  it('counts over the period asked', async () => {
    const { refusals } = await listed({
      since: new Date(Date.now() - 60 * MS_PER_DAY).toISOString(),
    });

    expect(refusals).toContainEqual({
      tool: 'fetch',
      code: 'NOT_FOUND',
      count: 1,
    });
  });
});

// The signals stay bounded whatever the call log holds (ADR 0036): only the
// tools the server registers are named, each count has a bounded number of
// rows, and the calls read are capped, which the answer says.
describe('list_usage_reports, signals bounded', () => {
  afterEach(() => harness.disconnect());

  const T0 = Date.now() - MS_PER_DAY;
  const logAt = (n, fields) => ({
    _user: f.FRANK,
    _company: f.CLIENT_GROUP,
    clientId: 'claude',
    method: 'tools/call',
    objectIds: [],
    durationMs: 1,
    outcome: 'error',
    code: 'NOT_FOUND',
    createdAt: new Date(T0 + n * 1000),
    ...fields,
  });
  const seedLogs = (callLogs) => harness.seed({ ...f.SEED, callLogs });

  it('counts every tool the server does not register as one unknown tool, never by its name', async () => {
    const COUNT = 20000;
    seedLogs(
      Array.from({ length: COUNT }, (_, n) =>
        logAt(n, { name: `invented_tool_${n}` })
      )
    );

    const answer = await listed();

    expect(answer.refusals).toEqual([
      { tool: 'unknown_tool', code: 'NOT_FOUND', count: COUNT },
    ]);
    expect(answer.retries).toEqual([
      { tool: 'unknown_tool', count: COUNT - 1 },
    ]);
    expect(JSON.stringify(answer)).not.toMatch(/invented_tool/);
  });

  // The cost is the server's CPU, measured on the counting alone: the time on
  // the wall depends on the other suites running beside it.
  it('counts the failures and the retries of the largest log read in linear time', () => {
    const calls = Array.from({ length: MAX_CALLS_READ }, (_, n) => ({
      method: 'tools/call',
      name: `invented_tool_${n}`,
      outcome: 'error',
      code: 'NOT_FOUND',
      _user: 'u',
      clientId: 'c',
      _company: 'g',
      createdAt: new Date(Date.UTC(2026, 0, 1) + n * 1000),
    }));
    const started = process.cpuUsage();
    failuresOf(calls);
    retriesOf(calls);
    const { user, system } = process.cpuUsage(started);

    expect((user + system) / 1000).toBeLessThan(2000);
  });

  it('caps the rows of the refusals', async () => {
    const consultant = await asConsultant();
    const { tools } = await consultant.listTools();
    const codes = [
      'NOT_FOUND',
      'CONFLICT',
      'INVALID_ARGUMENTS',
      'NOT_ALLOWED',
      'PERIOD_BACKWARDS',
    ];
    const logs = tools.flatMap((tool, t) =>
      codes.map((code, c) =>
        logAt(t * codes.length + c, { name: tool.name, code })
      )
    );
    expect(logs.length).toBeGreaterThan(100);
    seedLogs(logs);

    expect((await listed()).refusals).toHaveLength(100);
  });

  it('counts the failures of the server apart from the refusals', async () => {
    seedLogs([
      logAt(0, { name: 'search', code: 'SERVER_ERROR' }),
      logAt(1, { name: 'search', code: 'SERVER_ERROR' }),
      logAt(2, { name: 'search', code: 'NOT_FOUND' }),
    ]);

    const { refusals, serverErrors } = await listed();

    expect(serverErrors).toEqual([{ tool: 'search', count: 2 }]);
    expect(refusals).toEqual([{ tool: 'search', code: 'NOT_FOUND', count: 1 }]);
  });

  it('says nothing was cut when every call of the period was read', async () => {
    seedLogs([logAt(0, { name: 'search' })]);

    const answer = await listed();

    expect(answer).not.toHaveProperty('signalsTruncated');
    expect(answer).not.toHaveProperty('countedSince');
  });

  it('says since when it counted, once the calls read reach their cap', async () => {
    seedLogs([0, 1, 2, 3].map((n) => logAt(n, { name: 'search' })));
    const {
      usageSignals,
    } = require('../../../packages/server/mcp/mcp-usage-signals.js');

    const signals = await usageSignals(
      { since: T0 - MS_PER_DAY, until: Date.now() },
      ['search'],
      { maxCalls: 3 }
    );

    expect(signals).toMatchObject({
      signalsTruncated: true,
      countedSince: new Date(T0 + 1000).toISOString(),
      refusals: [{ tool: 'search', code: 'NOT_FOUND', count: 3 }],
    });
  });
});
