/**
 * @jest-environment ./tests/helpers/node-globals-environment.js
 */
'use strict';

// A user who is not a super admin approves their retex in their client
// (ADR 0035, epic #1770). A client that declares the form elicitation, in
// the 2026 protocol, shows the person a form the server wrote, in the
// language of their LePatron account, and the server keeps the retex only
// on their yes: the assistant's word (approvedByUser) no longer does it
// alone. Any other client keeps the assistant's word, as before.

const harness = require('../../helpers/mcp-harness');
const f = require('../../helpers/mcp-fixtures');
const e = require('../../helpers/mcp-elicitation');
const {
  MAX_RETEX_FORMS_PER_HOUR,
} = require('../../../packages/server/mcp/mcp-retex-forms.js');

const { YES, NO, DECLINE, CANCEL } = harness;
const { SUBJECT_LINES, LENGTH_DIVERGENCE } = e;
const REPORT = 'report_retex';
const DAY_CAP = 200;

// A complement about know-how no expertise covers yet.
const ORPHAN_COMPLEMENT = {
  kind: 'complement',
  category: 'redaction',
  part: 'preheader',
  missing: 'Nothing on preheaders in Arabic',
  brought: 'An Arabic preheader is cut after about 40 characters in Gmail',
  source: 'Rendering tests on Gmail and Outlook',
};

const kept = () => harness.stored('retex');

describe('the retex approved in a form (ADR 0035)', () => {
  beforeAll(() => e.warmUp(), 30000);
  beforeEach(() => {
    harness.seed(e.SEED);
    e.allowRetex();
  });
  afterEach(() => harness.disconnect());

  describe("the assistant's word without the form", () => {
    it("keeps a client user's retex on their approval, for a client without the form", async () => {
      const answer = await e.call(await e.asClient(), REPORT, {
        ...LENGTH_DIVERGENCE,
        approvedByUser: true,
      });

      expect(answer).toEqual({ kept: true, retexId: expect.any(String) });
      expect(kept()).toEqual([
        expect.objectContaining({ approvedVia: 'assistant' }),
      ]);
    });

    it('keeps the approval for a client that declares the elicitation by URL only', async () => {
      const client = await e.asClient(null, { elicitationModes: { url: {} } });

      const answer = await e.call(client, REPORT, {
        ...LENGTH_DIVERGENCE,
        approvedByUser: true,
      });

      expect(answer.kept).toBe(true);
      expect(client.forms).toEqual([]);
    });

    it('keeps nothing on a no sent by a client that declares no form, whatever the assistant says', async () => {
      const client = await e.asClient(null, { manual: true });

      const result = await e.answered(
        client,
        REPORT,
        { ...LENGTH_DIVERGENCE, approvedByUser: true },
        undefined,
        DECLINE()
      );

      expect(harness.answerOf(result)).toEqual({
        kept: false,
        confirmed: false,
        reason: 'approval',
      });
      expect(kept()).toEqual([]);
    });
  });

  describe('the form', () => {
    it('answers a form at the first call, in French, and keeps the retex on the yes', async () => {
      const client = await e.asClient(YES);

      const answer = await e.call(client, REPORT, LENGTH_DIVERGENCE);

      expect(client.forms).toHaveLength(1);
      const [form] = client.forms;
      const decided = `Décidé\nÉcrit par l'assistant\u00a0: «\u00a0${LENGTH_DIVERGENCE.decided}\u00a0»`;
      const about = `Sur l'expertise ${SUBJECT_LINES}, section length.`;
      expect(form.message).toContain(decided);
      expect(form.message).toContain(LENGTH_DIVERGENCE.why);
      expect(form.message).toContain(about);
      // The server's facts come after what the assistant wrote.
      expect(form.message.indexOf(decided)).toBeLessThan(
        form.message.indexOf(about)
      );
      expect(e.choicesOf(form)).toEqual({ yes: 'Oui, envoyer', no: 'Non' });
      expect(answer).toEqual({ kept: true, retexId: expect.any(String) });
      expect(kept()).toEqual([
        expect.objectContaining({ approvedVia: 'form' }),
      ]);
    });

    it('names the know-how of a complement about no skill or expertise', async () => {
      const client = await e.asClient(YES);

      await e.call(client, REPORT, ORPHAN_COMPLEMENT);

      expect(client.forms[0].message).toContain(
        'Savoir-faire\u00a0: redaction, preheader.'
      );
    });

    it('writes the form in English for an English account', async () => {
      e.inEnglish(f.FRANK);
      const client = await e.asClient(YES);

      await e.call(client, REPORT, LENGTH_DIVERGENCE);

      const [form] = client.forms;
      expect(form.message).toContain(
        `Decided\nWritten by the assistant: "${LENGTH_DIVERGENCE.decided}"`
      );
      expect(e.choicesOf(form)).toEqual({ yes: 'Yes, send', no: 'No' });
    });

    it('never asks a user whose company does not allow retex', async () => {
      harness.update('groups', f.CLIENT_GROUP, { allowRetex: false });
      const client = await e.asClient(YES);

      const answer = await e.call(client, REPORT, LENGTH_DIVERGENCE);

      expect(answer).toEqual({ kept: false, reason: 'company' });
      expect(client.forms).toEqual([]);
    });

    it('never asks once the company reached its retex of the day', async () => {
      harness.seed({
        ...e.SEED,
        retex: Array.from({ length: DAY_CAP }, () => ({
          ...ORPHAN_COMPLEMENT,
          _company: f.CLIENT_GROUP,
          author: 'client',
          status: 'open',
          createdAt: new Date(),
        })),
      });
      e.allowRetex();
      const client = await e.asClient(YES);

      const answer = await e.call(client, REPORT, LENGTH_DIVERGENCE);

      expect(answer).toEqual({ kept: false, reason: 'limit' });
      expect(client.forms).toEqual([]);
    });

    it('shows a connection a bounded number of retex forms in an hour', async () => {
      const client = await e.asClient(YES, { manual: true });
      const asked = [];
      for (let i = 0; i < MAX_RETEX_FORMS_PER_HOUR; i += 1) {
        // eslint-disable-next-line no-await-in-loop
        asked.push(await e.callManually(client, REPORT, LENGTH_DIVERGENCE));
      }

      const past = await e.callManually(client, REPORT, LENGTH_DIVERGENCE);

      expect(asked.every((r) => r.resultType === 'input_required')).toBe(true);
      expect(harness.answerOf(past)).toEqual({ kept: false, reason: 'limit' });
    });

    it("keeps a super admin's retex without a form", async () => {
      const client = await e.asAuthor(YES);

      const answer = await e.call(client, REPORT, LENGTH_DIVERGENCE);

      expect(answer.kept).toBe(true);
      expect(client.forms).toEqual([]);
      expect(kept()[0].approvedVia).toBeNull();
    });
  });

  describe('the answer', () => {
    it.each([
      ['answers no', NO],
      ['declines', DECLINE],
      ['cancels', CANCEL],
    ])(
      'keeps nothing, counted as dropped for approval, when the person %s',
      async (_case, answer) => {
        const client = await e.asClient(answer);

        const result = await e.call(client, REPORT, {
          ...LENGTH_DIVERGENCE,
          approvedByUser: true,
        });

        expect(result).toEqual({
          kept: false,
          confirmed: false,
          reason: 'approval',
        });
        expect(client.forms).toHaveLength(1);
        expect(kept()).toEqual([]);
      }
    );

    it('keeps nothing on an accepted form without the choice', async () => {
      const client = await e.asClient(YES, { manual: true });
      const asked = await e.callManually(client, REPORT, LENGTH_DIVERGENCE);

      const result = await e.answered(
        client,
        REPORT,
        LENGTH_DIVERGENCE,
        asked.requestState,
        { action: 'accept', content: {} }
      );

      expect(harness.answerOf(result)).toMatchObject({
        kept: false,
        confirmed: false,
      });
      expect(kept()).toEqual([]);
    });

    it("keeps nothing on the user's approval alone for a client that declares the form", async () => {
      const client = await e.asClient(YES, { manual: true });

      const result = await e.callManually(client, REPORT, {
        ...LENGTH_DIVERGENCE,
        approvedByUser: true,
      });

      expect(result.resultType).toBe('input_required');
      expect(kept()).toEqual([]);
    });

    it('keeps one retex for one yes', async () => {
      const client = await e.asClient(YES, { manual: true });
      const asked = await e.callManually(client, REPORT, LENGTH_DIVERGENCE);
      const first = await e.answered(
        client,
        REPORT,
        LENGTH_DIVERGENCE,
        asked.requestState
      );

      const again = await e.answered(
        client,
        REPORT,
        LENGTH_DIVERGENCE,
        asked.requestState
      );

      expect(harness.answerOf(first).kept).toBe(true);
      expect(harness.answerOf(again).error).toMatch(/confirmation/i);
      expect(kept()).toHaveLength(1);
    });

    it('refuses a retex changed between the form and the answer', async () => {
      const client = await e.asClient(YES, { manual: true });
      const asked = await e.callManually(client, REPORT, LENGTH_DIVERGENCE);

      const result = await e.answered(
        client,
        REPORT,
        { ...LENGTH_DIVERGENCE, why: 'Another reason the person never read' },
        asked.requestState
      );

      expect(harness.answerOf(result).error).toMatch(/confirmation/i);
      expect(kept()).toEqual([]);
    });

    it('refuses a yes given more than an hour after the form', async () => {
      const client = await e.asClient(YES, { manual: true });
      const asked = await e.callManually(client, REPORT, LENGTH_DIVERGENCE);

      const result = await e.anHourLater(() =>
        e.answered(client, REPORT, LENGTH_DIVERGENCE, asked.requestState)
      );

      expect(harness.answerOf(result).error).toMatch(/confirmation/i);
      expect(kept()).toEqual([]);
    });
  });
});
