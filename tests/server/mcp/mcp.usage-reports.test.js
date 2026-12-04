/**
 * @jest-environment ./tests/helpers/node-globals-environment.js
 */
'use strict';

// Usage reports (ADR 0036, GLOSSARY.md): what a connected assistant reports
// of its own use of LePatron, a tool it lacked, a description that misled
// it, a refusal that did not tell it what to do. It holds nothing of the
// conversation nor of the company, reaches the platform company only, and a
// super admin reads and closes it. Apart from a feedback, the person's
// rating (mcp.feedback.test.js), and from a retex, what the work taught about
// know-how (mcp.retex.test.js).

const harness = require('../../helpers/mcp-harness');
const f = require('../../helpers/mcp-fixtures');
const {
  REPORT,
  MS_PER_MINUTE,
  MS_PER_DAY,
  UNCLEAR_REFUSAL,
  NO_ARCHIVE,
  call,
  toolsOf,
  asFrank,
  report,
} = require('../../helpers/mcp-usage-report-fixtures');

// Turned on by #1788 (an assistant sends a usage report)
describe.skip('report_usage', () => {
  beforeEach(() => harness.seed(f.SEED));
  afterEach(() => harness.disconnect());

  it('records a usage report', async () => {
    expect(await report(UNCLEAR_REFUSAL)).toEqual({
      recorded: true,
      reportId: expect.any(String),
    });
  });

  it('records a tool that does not exist as none', async () => {
    expect(await report(NO_ARCHIVE)).toMatchObject({ recorded: true });
  });

  it('keeps who reported, from which application and company, until the end of its log retention', async () => {
    harness.update('groups', f.CLIENT_GROUP, { logRetentionDays: 7 });
    const before = Date.now();

    await report(UNCLEAR_REFUSAL);

    const [stored] = harness.stored('usageReports');
    expect(stored).toMatchObject({
      _user: f.FRANK,
      _company: f.CLIENT_GROUP,
      clientId: 'claude',
      tool: 'compare_versions',
      kind: 'unclear_refusal',
      code: 'NOT_FOUND',
      status: 'open',
    });
    const expiresAt = new Date(stored.expiresAt).getTime();
    expect(expiresAt).toBeGreaterThanOrEqual(before + 7 * MS_PER_DAY);
    expect(expiresAt).toBeLessThan(before + 8 * MS_PER_DAY);
  });

  it('refuses a tool the server does not register', async () => {
    const answer = await report({
      ...UNCLEAR_REFUSAL,
      tool: 'archive_expertise',
    });

    expect(answer.error).toMatch(/tool/);
    expect(answer.error).toMatch(/none/);
  });

  it('refuses a kind it does not know', async () => {
    const answer = await report({ ...UNCLEAR_REFUSAL, kind: 'slow' });

    expect(answer.error).toMatch(/kind/);
  });

  it('refuses a code no refusal of LePatron carries', async () => {
    const answer = await report({ ...UNCLEAR_REFUSAL, code: 'TEAPOT' });

    expect(answer.error).toMatch(/code/);
  });

  it.each([
    ['intent', 301],
    ['happened', 501],
    ['suggestion', 301],
  ])('refuses a %s longer than %i characters', async (field, length) => {
    const answer = await report({
      ...UNCLEAR_REFUSAL,
      [field]: 'x'.repeat(length),
    });

    expect(answer.error).toMatch(new RegExp(field));
  });

  // Covered by the company's MCP access: no permission of its own, unlike a
  // retex (ADR 0036).
  it('is open to a client user whose company does not allow the retex', async () => {
    harness.update('groups', f.CLIENT_GROUP, { allowRetex: false });

    expect(await toolsOf(await asFrank())).toContain(REPORT);
    expect(await report(UNCLEAR_REFUSAL)).toMatchObject({ recorded: true });
  });

  it('is refused to a company without MCP access', async () => {
    const client = await harness.connectAs(f.NINA);

    expect((await call(client, REPORT, UNCLEAR_REFUSAL)).error).toBeDefined();
  });

  it('asks the person nothing: no form, even through a client that can show one', async () => {
    const client = await harness.connectModernAs(f.FRANK, {
      elicitation: harness.YES,
    });

    expect(await call(client, REPORT, UNCLEAR_REFUSAL)).toMatchObject({
      recorded: true,
    });
    expect(client.forms).toEqual([]);
  });

  it('describes itself in English: what to report, nothing of the conversation, and the line that tells the person', async () => {
    const { tools } = await (await asFrank()).listTools();
    const { description } = tools.find((tool) => tool.name === REPORT);

    expect(description).toMatch(/nothing of the conversation/i);
    expect(description).toMatch(/in one line/i);
    expect(description).toMatch(/in English/i);
  });
});

// Turned on by #1789 (five an hour per connection, same-day duplicates)
describe.skip('report_usage limits', () => {
  beforeEach(() => harness.seed(f.SEED));
  afterEach(() => harness.disconnect());

  // Six reports, each of its own tool and kind.
  const SIX = [
    { ...UNCLEAR_REFUSAL },
    { ...NO_ARCHIVE },
    { ...UNCLEAR_REFUSAL, kind: 'misleading_description', code: undefined },
    {
      ...UNCLEAR_REFUSAL,
      tool: 'fetch',
      kind: 'missing_information',
      code: undefined,
    },
    {
      ...UNCLEAR_REFUSAL,
      tool: 'search',
      kind: 'too_many_calls',
      code: undefined,
    },
    { ...NO_ARCHIVE, kind: 'overall' },
  ];

  const sendAll = async (client, reports) => {
    const answers = [];
    for (const args of reports) {
      // eslint-disable-next-line no-await-in-loop
      answers.push(await call(client, REPORT, args));
    }
    return answers;
  };

  it('refuses the sixth report of the hour on a connection, with the wait', async () => {
    const answers = await sendAll(await asFrank(), SIX);

    answers
      .slice(0, 5)
      .forEach((a) => expect(a).toMatchObject({ recorded: true }));
    expect(answers[5].error).toMatch(/RATE_LIMITED/);
    expect(answers[5].error).toMatch(/minute/);
  });

  it('counts another connection apart', async () => {
    await sendAll(await asFrank('grant-frank-1'), SIX.slice(0, 5));

    expect(await report(SIX[5], 'grant-frank-2')).toMatchObject({
      recorded: true,
    });
  });

  it('takes reports again once the hour is over', async () => {
    const client = await asFrank();
    await sendAll(client, SIX.slice(0, 5));

    harness.advanceClock(61 * MS_PER_MINUTE);

    expect(await call(client, REPORT, SIX[5])).toMatchObject({
      recorded: true,
    });
  });

  it('answers a tool and a kind already reported that day on the connection as a success, and stores it once', async () => {
    const client = await asFrank();

    await call(client, REPORT, UNCLEAR_REFUSAL);
    const again = await call(client, REPORT, {
      ...UNCLEAR_REFUSAL,
      happened: 'The same refusal, worded otherwise.',
    });

    expect(again).toEqual({ recorded: false, alreadyReported: true });
    expect(harness.stored('usageReports')).toHaveLength(1);
  });

  it('takes the same tool and kind again the next day', async () => {
    const client = await asFrank();
    await call(client, REPORT, UNCLEAR_REFUSAL);

    harness.advanceClock(25 * 60 * MS_PER_MINUTE);

    expect(await call(client, REPORT, UNCLEAR_REFUSAL)).toMatchObject({
      recorded: true,
    });
  });
});
