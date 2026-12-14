/**
 * @jest-environment ./tests/helpers/node-globals-environment.js
 */
'use strict';

// The call log of the MCP server (ADR 0012): who called what, from which
// connected application, how long it took and how it ended. Metadata only:
// neither what LePatron answered nor what the user typed is kept. A log goes
// at the end of the group's log retention.

const fs = require('fs');
const path = require('path');
const harness = require('../../helpers/mcp-harness');
const f = require('../../helpers/mcp-fixtures');

const MS_PER_DAY = 24 * 3600 * 1000;
const SUBJECT_LINES = 'redaction.subject-line';
const COMMENT = 'The subject lines were too long for our brand';

describe('call log', () => {
  beforeEach(() => harness.seed(f.SEED));
  afterEach(() => harness.disconnect());

  // The call log is written in the background: read once it is.
  const logs = () => harness.callLogs();

  it('logs a call with who made it, from where, and how it ended', async () => {
    const client = await harness.connectAs(f.FRANK, { clientId: 'claude' });

    await client.readResource({
      uri: `lepatron://expertises/${SUBJECT_LINES}`,
    });

    expect(await logs()).toEqual([
      expect.objectContaining({
        _user: f.FRANK,
        _company: f.CLIENT_GROUP,
        clientId: 'claude',
        method: 'resources/read',
        objectIds: [`lepatron://expertises/${SUBJECT_LINES}`],
        outcome: 'ok',
        durationMs: expect.any(Number),
      }),
    ]);
  });

  it('logs the tool called and the ids it was given, not the rest of what was typed', async () => {
    const client = await harness.connectAs(f.FRANK);

    await client.callTool({
      name: 'submit_feedback',
      arguments: {
        rating: 'down',
        comment: COMMENT,
        references: [{ kind: 'expertise', id: SUBJECT_LINES }],
      },
    });

    const [log] = await logs();
    expect(log).toMatchObject({
      method: 'tools/call',
      name: 'submit_feedback',
      objectIds: [SUBJECT_LINES],
    });
    expect(JSON.stringify(log)).not.toContain(COMMENT);
  });

  // The log is read before the tool checks its arguments: it keeps the ids
  // the tool declares, bounded, and nothing else of what was sent.
  describe('what it keeps of the arguments', () => {
    const LONG = 'x'.repeat(100000);
    const callTool = async (name, args) => {
      const client = await harness.connectAs(f.FRANK);
      await client.callTool({ name, arguments: args }).catch(() => null);
      return (await logs())[0];
    };

    it('keeps no argument the tool does not declare, whatever its name', async () => {
      const log = await callTool('submit_feedback', {
        rating: 'up',
        notesId: LONG,
        references: [{ kind: 'skill', id: 'redaction.subject-ideas' }],
      });

      expect(log.outcome).toBe('ok');
      expect(log.objectIds).toEqual(['redaction.subject-ideas']);
      expect(JSON.stringify(log)).not.toContain('xxxx');
    });

    // The server is built for every request: what a tool declares is read
    // once, not on each of them.
    it('reads the ids a tool declares once', async () => {
      const { z } = require('zod');
      await harness.connectAs(f.FRANK);
      const toJSONSchema = jest.spyOn(z, 'toJSONSchema');

      await harness.connectAs(f.FRANK);
      await harness.connectAs(f.ERIN);

      const calls = toJSONSchema.mock.calls.length;
      toJSONSchema.mockRestore();
      expect(calls).toBe(0);
    });

    it('cuts an id at 200 characters', async () => {
      const log = await callTool('submit_feedback', {
        rating: 'up',
        references: [{ kind: 'skill', id: LONG }],
      });

      expect(log.objectIds).toEqual(['x'.repeat(200)]);
    });

    it('keeps 20 ids at most', async () => {
      const log = await callTool('submit_feedback', {
        rating: 'up',
        references: Array.from({ length: 5000 }, (_, i) => ({
          kind: 'skill',
          id: `skill-${i}`,
        })),
      });

      expect(log.objectIds).toHaveLength(20);
    });

    it('keeps a tool the server does not register as unknown, never as it was named', async () => {
      const tool = await callTool(`archive_${LONG}`, {});

      expect(tool.name).toBe('unknown_tool');
    });

    it('cuts the address of a resource at 500 characters', async () => {
      const client = await harness.connectAs(f.FRANK);
      await client
        .readResource({ uri: `lepatron://${LONG}` })
        .catch(() => null);
      const [resource] = await logs();

      expect(resource.objectIds[0]).toHaveLength(500);
    });
  });

  it('keeps nothing of what LePatron answered', async () => {
    const client = await harness.connectAs(f.FRANK);

    const { contents } = await client.readResource({
      uri: `lepatron://expertises/${SUBJECT_LINES}`,
    });

    expect(contents[0].text).toContain('Keep the subject under 50 characters.');
    expect(JSON.stringify(await logs())).not.toContain('50 characters');
  });

  it('logs a tool that reported an error as an error', async () => {
    const client = await harness.connectAs(f.FRANK);

    await client.callTool({
      name: 'submit_feedback',
      arguments: {
        rating: 'up',
        references: [{ kind: 'mailing', id: f.M_PROMO }],
      },
    });

    expect((await logs())[0].outcome).toBe('error');
  });

  // A refusal is no failure of the server: the log tells them apart.
  it('logs a call refused to who makes it as refused', async () => {
    const client = await harness.connectAs(f.FRANK);
    harness.update('groups', f.CLIENT_GROUP, { enableMcp: false });

    await expect(client.listResources()).rejects.toThrow();
    await client.callTool({
      name: 'submit_feedback',
      arguments: { rating: 'up' },
    });

    expect(await logs()).toEqual([
      expect.objectContaining({
        _user: f.FRANK,
        method: 'resources/list',
        outcome: 'refused',
      }),
      expect.objectContaining({ method: 'tools/call', outcome: 'refused' }),
    ]);
  });

  it('logs the first call refused by the rate limit, not each one after it', async () => {
    const client = await harness.connectAs(f.FRANK);
    for (let i = 0; i < 60; i += 1) {
      // eslint-disable-next-line no-await-in-loop
      await client.listResources();
    }

    await expect(client.listResources()).rejects.toThrow(/limit/i);
    await expect(client.listResources()).rejects.toThrow(/limit/i);

    expect(
      (await logs()).filter((log) => log.outcome === 'rate_limited')
    ).toHaveLength(1);
  });

  it('goes at the end of the group’s log retention', async () => {
    harness.update('groups', f.CLIENT_GROUP, { logRetentionDays: 7 });
    const client = await harness.connectAs(f.FRANK);
    const before = Date.now();

    await client.listResources();

    const { expiresAt } = (await logs())[0];
    expect(new Date(expiresAt).getTime()).toBeGreaterThanOrEqual(
      before + 7 * MS_PER_DAY
    );
    expect(new Date(expiresAt).getTime()).toBeLessThan(before + 8 * MS_PER_DAY);
  });

  // The log is written in the background, its company's retention known from
  // who made the call, or read a minute at most for a call without one.
  describe('what writing it costs a call', () => {
    const models = () =>
      require('../../../packages/server/common/models.common.js');

    it('answers without waiting for the log to be written', async () => {
      let written;
      const create = jest
        .spyOn(models().McpCallLogs, 'create')
        .mockImplementationOnce(
          () =>
            new Promise((resolve) => {
              written = resolve;
            })
        );
      const client = await harness.connectAs(f.FRANK);

      await expect(client.listResources()).resolves.toBeDefined();

      expect(create).toHaveBeenCalledTimes(1);
      written();
      create.mockRestore();
    });

    // What stops the server (the stdio bridge) waits for the calls still
    // running, and for their logs.
    it('is waited for, with the calls still running, by what stops the server', async () => {
      const {
        callsAndLogsDone,
      } = require('../../../packages/server/mcp/mcp-call-log.js');
      const client = await harness.connectAs(f.FRANK);
      let answer;
      const held = new Promise((resolve) => {
        answer = resolve;
      });
      const find = models().Expertises.aggregate;
      const aggregate = jest
        .spyOn(models().Expertises, 'aggregate')
        .mockImplementationOnce(async (...args) => {
          await held;
          return find(...args);
        });
      const call = client.listResources();
      await new Promise((resolve) => setTimeout(resolve, 20));
      let done = false;
      const stopped = callsAndLogsDone({ pollMs: 5 }).then(() => {
        done = true;
      });

      await new Promise((resolve) => setTimeout(resolve, 30));
      expect(done).toBe(false);
      answer();
      await call;
      await stopped;

      expect((await logs()).map((log) => log.method)).toEqual([
        'resources/list',
      ]);
      aggregate.mockRestore();
    });

    it('reads the company once for a call, to know who makes it', async () => {
      const client = await harness.connectAs(f.FRANK);
      const findById = jest.spyOn(models().Groups, 'findById');

      await client.listResources();
      await logs();

      expect(findById).toHaveBeenCalledTimes(1);
      findById.mockRestore();
    });

    it('reads the retention of a company again once it changes', async () => {
      const client = await harness.connectAs(f.DEAN);
      const findById = jest.spyOn(models().Groups, 'findById');
      const {
        forgetRetention,
      } = require('../../../packages/server/mcp/mcp-call-log.js');

      await client.listResources().catch(() => null);
      await logs();
      harness.update('groups', f.CLIENT_GROUP, { logRetentionDays: 7 });
      forgetRetention(f.CLIENT_GROUP);
      await client.listResources().catch(() => null);
      const kept = await logs();

      expect(findById).toHaveBeenCalledTimes(2);
      const days = (new Date(kept[1].expiresAt) - Date.now()) / 86400000;
      expect(days).toBeLessThan(7.01);
      findById.mockRestore();
    });

    it('reads the retention of a company once a minute for calls without an identity', async () => {
      const client = await harness.connectAs(f.DEAN);
      const findById = jest.spyOn(models().Groups, 'findById');

      await client.listResources().catch(() => null);
      await logs();
      await client.listResources().catch(() => null);
      const kept = await logs();

      expect(findById).toHaveBeenCalledTimes(1);
      expect(kept.map((log) => log.outcome)).toEqual(['refused', 'refused']);
      findById.mockRestore();
    });
  });

  it('is not logged for a connection that only asks what the server is', async () => {
    await harness.connectAs(f.FRANK);

    expect(await logs()).toEqual([]);
  });
});

// Every refusal has a code the call log keeps (#1787). A
// refusal carries a stable code, which the log keeps beside the outcome and
// a usage report names (ADR 0036); the refusal ends with it, as a label.
describe('the code of a refusal', () => {
  beforeEach(() => harness.seed(f.SEED));
  afterEach(() => harness.disconnect());

  const logs = () => harness.callLogs();
  const feedback = async (args) => {
    const client = await harness.connectAs(f.FRANK);
    return harness.answerOf(
      await client.callTool({ name: 'submit_feedback', arguments: args })
    );
  };

  it('keeps the code of a refusal beside its outcome', async () => {
    await feedback({
      rating: 'up',
      references: [{ kind: 'mailing', id: f.M_PROMO }],
    });

    expect((await logs())[0]).toMatchObject({
      name: 'submit_feedback',
      outcome: 'error',
      code: 'NOT_FOUND',
    });
  });

  it('codes arguments the tool refuses as invalid', async () => {
    await feedback({ rating: 4 });

    expect((await logs())[0]).toMatchObject({
      outcome: 'error',
      code: 'INVALID_ARGUMENTS',
    });
  });

  it('ends arguments the schema refuses with their code too', async () => {
    const answer = await feedback({ rating: 4 });

    expect(answer.error).toMatch(/Code: INVALID_ARGUMENTS\.$/);
  });

  // A tool the client names and the server does not offer it.
  it('codes a call to a tool that does not exist as not found', async () => {
    const client = await harness.connectAs(f.FRANK);

    await expect(
      client.callTool({ name: 'list_usage_reports', arguments: {} })
    ).rejects.toThrow(/not found/);

    expect((await logs())[0]).toMatchObject({
      outcome: 'error',
      code: 'NOT_FOUND',
    });
  });

  it('keeps no code for a call that succeeds', async () => {
    await feedback({ rating: 'up' });

    expect((await logs())[0]).toMatchObject({ outcome: 'ok', code: null });
  });

  it('ends the refusal with its code, as a label', async () => {
    const answer = await feedback({
      rating: 'up',
      references: [{ kind: 'mailing', id: f.M_PROMO }],
    });

    expect(answer.error).toMatch(/not found/i);
    expect(answer.error).toMatch(/Code: NOT_FOUND\.$/);
  });

  // Every refusal a tool writes carries its own code (ADR 0036).
  it('logs every refusal with a code of its own, never UNCODED', async () => {
    const client = await harness.connectAs(f.FRANK);
    await client.callTool({ name: 'fetch', arguments: { id: 'nothing:here' } });
    await client.callTool({
      name: 'list_mailings',
      arguments: { createdAfter: '2026-02-01', createdBefore: '2026-01-01' },
    });
    await client.callTool({ name: 'submit_feedback', arguments: {} });

    const codes = (await logs()).map((log) => log.code);
    codes.forEach((code) => expect(code).toMatch(/^[A-Z][A-Z_]+$/));
    expect(codes).not.toContain('UNCODED');
  });

  it('codes a failure of the server apart from the refusals', async () => {
    const {
      Expertises,
    } = require('../../../packages/server/common/models.common.js');
    const read = jest
      .spyOn(Expertises, 'distinct')
      .mockRejectedValue(new Error('lost the connection'));
    const client = await harness.connectAs(f.FRANK);

    await client.callTool({
      name: 'find_applicable_expertises',
      arguments: { scope: ['subject'], categories: ['redaction'] },
    });
    read.mockRestore();

    expect((await logs())[0]).toMatchObject({
      outcome: 'error',
      code: 'SERVER_ERROR',
    });
  });

  // The code is set where the refusal is written: none is left without one,
  // and none is added without one. A site that must stay so is named here.
  it('writes no refusal UNCODED in the server', () => {
    // Each with the reason it names UNCODED, writing no refusal.
    const ALLOWED_UNCODED_SITES = Object.freeze({
      'mcp-usage-signals.js': 'reads the log: a code it does not know',
    });
    const dir = path.join(__dirname, '../../../packages/server/mcp');
    const sites = fs
      .readdirSync(dir)
      .filter((file) => file.endsWith('.js'))
      .filter((file) => file !== 'mcp-refusal-codes.js')
      .filter((file) =>
        /REFUSAL_CODES\.UNCODED|'UNCODED'/.test(
          fs.readFileSync(path.join(dir, file), 'utf8')
        )
      );

    expect(sites).toEqual(Object.keys(ALLOWED_UNCODED_SITES));
  });
});
