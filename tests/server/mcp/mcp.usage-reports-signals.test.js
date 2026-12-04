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
  MS_PER_MINUTE,
  MS_PER_DAY,
  listed,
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
