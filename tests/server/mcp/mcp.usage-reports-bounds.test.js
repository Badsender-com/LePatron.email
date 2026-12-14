/**
 * @jest-environment ./tests/helpers/node-globals-environment.js
 */
'use strict';

// The bounds of report_usage (ADR 0036): they hold for reports sent at once,
// per connection, per account and per company, and its words point at no
// person, address or record.

const harness = require('../../helpers/mcp-harness');
const f = require('../../helpers/mcp-fixtures');
const {
  REPORT,
  UNCLEAR_REFUSAL,
  NO_ARCHIVE,
  call,
  asFrank,
  report,
} = require('../../helpers/mcp-usage-report-fixtures');

const KINDS = [
  'missing_tool',
  'misleading_description',
  'unclear_refusal',
  'missing_information',
  'too_many_calls',
  'overall',
  'other',
];
// A report of its own tool and kind, the nth.
const distinct = (n) => ({
  ...NO_ARCHIVE,
  kind: KINDS[n % KINDS.length],
  tool: ['none', 'list_mailings', 'fetch', 'search'][Math.floor(n / 7)],
});

describe('report_usage, reports sent at once', () => {
  beforeEach(() => harness.seed(f.SEED));
  afterEach(() => harness.disconnect());

  it('keeps five of them on a connection, and answers the duplicates as such', async () => {
    const client = await asFrank();
    const sent = [0, 1, 2, 3, 4, 5].map(distinct);

    const answers = await Promise.all(
      [...sent, sent[0], sent[1]].map((args) => call(client, REPORT, args))
    );

    expect(harness.stored('usageReports')).toHaveLength(5);
    expect(answers.filter((a) => a.alreadyReported)).toHaveLength(2);
    expect(answers.filter((a) => a.recorded)).toHaveLength(5);
    expect(
      answers.filter((a) => /Code: RATE_LIMITED\.$/.test(a.error || ''))
    ).toHaveLength(1);
  });

  it('takes the same tool and kind from another connection', async () => {
    await report(UNCLEAR_REFUSAL, 'grant-frank-1');

    expect(await report(UNCLEAR_REFUSAL, 'grant-frank-2')).toMatchObject({
      recorded: true,
    });
    expect(harness.stored('usageReports')).toHaveLength(2);
  });

  it('keeps twenty a day per account, across its connections', async () => {
    const answers = [];
    for (const grant of [1, 2, 3, 4, 5]) {
      // eslint-disable-next-line no-await-in-loop
      const client = await asFrank(`grant-frank-${grant}`);
      for (const n of [0, 1, 2, 3, 4]) {
        // eslint-disable-next-line no-await-in-loop
        answers.push(await call(client, REPORT, distinct(n)));
      }
    }

    expect(answers.filter((a) => a.recorded)).toHaveLength(20);
    expect(answers[20].error).toMatch(/This account sent 20 usage reports/);
    expect(harness.stored('usageReports')).toHaveLength(20);
  });

  it('keeps fifty a day per company, across its users', async () => {
    const {
      storedWithin,
    } = require('../../../packages/server/mcp/mcp-usage-report-limits.js');
    const answers = [];
    for (let n = 0; n < 51; n += 1) {
      // Each from its own user and connection: only the company counts.
      const caller = {
        userId: `user-${n}`,
        companyId: f.CLIENT_GROUP,
        clientId: 'claude',
        connectionId: `grant-${n}`,
      };
      // eslint-disable-next-line no-await-in-loop
      answers.push(
        await storedWithin(caller, {
          _company: f.CLIENT_GROUP,
          connectionId: caller.connectionId,
          tool: 'none',
          kind: 'other',
          day: '2026-12-07',
        })
      );
    }

    expect(answers.filter((a) => a.report)).toHaveLength(50);
    expect(answers[50].over).toMatchObject({ scope: 'company' });
  });

  it('stores nothing for a company without MCP access', async () => {
    const client = await harness.connectAs(f.NINA, { grantId: 'grant-nina' });

    expect((await call(client, REPORT, UNCLEAR_REFUSAL)).error).toBeDefined();
    expect(harness.stored('usageReports')).toEqual([]);
  });
});

describe('report_usage, its words', () => {
  beforeEach(() => harness.seed(f.SEED));
  afterEach(() => harness.disconnect());

  it.each([
    ['an email address', 'intent', 'Send to anna.smith@example.com'],
    ['a link', 'happened', 'The preview at https://example.com/x failed'],
    ['a link', 'suggestion', 'Document it on www.example.com'],
    [
      'the identifier of a record',
      'happened',
      'Mailing 64b8f0c2a1d3e4f5a6b7c8d9 was not found',
    ],
  ])(
    'refuses %s in %s, and says how to write it again',
    async (what, field, text) => {
      const answer = await report({ ...UNCLEAR_REFUSAL, [field]: text });

      expect(answer.error).toMatch(new RegExp(`^${field} holds ${what}`));
      expect(answer.error).toMatch(/Write it again/);
      expect(answer.error).toMatch(/Code: INVALID_ARGUMENTS\.$/);
      expect(harness.stored('usageReports')).toEqual([]);
    }
  );

  it('names the resources of LePatron', async () => {
    expect(
      await report({
        ...UNCLEAR_REFUSAL,
        happened: 'I read lepatron://skills/usage first, as told.',
      })
    ).toMatchObject({ recorded: true });
  });

  it.each(['intent', 'happened'])(
    'refuses %s made of spaces only',
    async (field) => {
      const answer = await report({ ...UNCLEAR_REFUSAL, [field]: ' \n\t ' });

      expect(answer.error).toMatch(new RegExp(`^${field} is empty`));
      expect(harness.stored('usageReports')).toEqual([]);
    }
  );

  it('keeps each field on one line, trimmed', async () => {
    await report({
      ...UNCLEAR_REFUSAL,
      happened: '  The refusal\nsaid\r\nnothing\u0007 more.  ',
      suggestion: '   ',
    });

    expect(harness.stored('usageReports')[0]).toMatchObject({
      happened: 'The refusal said nothing more.',
      suggestion: null,
    });
  });
});
