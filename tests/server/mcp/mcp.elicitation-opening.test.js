/**
 * @jest-environment ./tests/helpers/node-globals-environment.js
 */
'use strict';

// The person confirms in their client what an assistant opens to every
// company (ADR 0035, epic #1770). A client that declares the form
// elicitation, in the 2026 protocol, shows the person a form the server
// wrote, in the language of their LePatron account, and the server opens
// only on their yes: the confirmation key no longer does it alone. Any other
// client confirms with the key, as before.

const harness = require('../../helpers/mcp-harness');
const f = require('../../helpers/mcp-fixtures');
const e = require('../../helpers/mcp-elicitation');

const { YES, NO, DECLINE, CANCEL } = harness;
const { SUBJECT_LINES, SPAM_WORDS, WRITE_SUBJECT, OPENING } = e;
const AUDIENCE = 'set_audience';
const SKILL_OPENING = { kind: 'skill', id: WRITE_SUBJECT, audience: 'all' };

const taskSkill = () =>
  harness.stored('skills').find((s) => s.skillId === WRITE_SUBJECT);

// The form a client that answers by itself was shown at the second call.
async function formOf(args, options = {}) {
  const client = await e.asAuthor(YES, options);
  const { confirmation } = await e.call(client, AUDIENCE, args);
  await e.call(client, AUDIENCE, { ...args, confirmation });
  return client.forms[0];
}

// The second call of a client that lets the test answer the form: what the
// server asked, and the arguments to call again with.
async function askedBy(client, args = OPENING) {
  const { confirmation } = await e.call(client, AUDIENCE, args);
  const again = { ...args, confirmation };
  return { asked: await e.callManually(client, AUDIENCE, again), again };
}

describe('the opening confirmed in a form (ADR 0035)', () => {
  beforeAll(() => e.warmUp(), 30000);
  beforeEach(() => harness.seed(e.SEED));
  afterEach(() => harness.disconnect());

  describe('the confirmation key without the form', () => {
    it('opens on the key for a 2026 client that does not declare the form elicitation', async () => {
      const client = await e.asAuthor();
      const { confirmation } = await e.call(client, AUDIENCE, OPENING);

      const answer = await e.call(client, AUDIENCE, {
        ...OPENING,
        confirmation,
      });

      expect(answer).toMatchObject({ audience: 'all', changed: true });
      expect(e.subjectLines().audience).toBe('all');
    });

    it('opens on the key for a client that declares the elicitation by URL only', async () => {
      const client = await e.asAuthor(null, {
        elicitationModes: { url: {} },
      });
      const { confirmation } = await e.call(client, AUDIENCE, OPENING);

      const answer = await e.call(client, AUDIENCE, {
        ...OPENING,
        confirmation,
      });

      expect(answer).toMatchObject({ audience: 'all', changed: true });
      expect(client.forms).toEqual([]);
    });

    it('opens on the key in the 2025 protocol, even for a client that declares the form', async () => {
      const client = await harness.connectAs(f.ALICE, {
        group: f.PLATFORM_GROUP,
        scopes: ['mcp:read', 'skills:write'],
        elicitation: YES,
      });
      const { confirmation } = await e.call(client, AUDIENCE, OPENING);

      const opened = await e.call(client, AUDIENCE, {
        ...OPENING,
        confirmation,
      });

      expect(opened.audience).toBe('all');
      expect(client.forms).toEqual([]);
    });

    it('opens nothing on a no sent by a client that declares no form', async () => {
      const client = await e.asAuthor(null, { manual: true });
      const { confirmation } = await e.call(client, AUDIENCE, OPENING);

      const result = await e.answered(
        client,
        AUDIENCE,
        { ...OPENING, confirmation },
        undefined,
        DECLINE()
      );

      expect(harness.answerOf(result)).toMatchObject({
        changed: false,
        confirmed: false,
      });
      expect(e.subjectLines().audience).toBe('platform');
    });
  });

  describe('the form', () => {
    it('answers a form at the second call, in French, and opens on the yes', async () => {
      const client = await e.asAuthor(YES);
      const { confirmation } = await e.call(client, AUDIENCE, OPENING);

      const answer = await e.call(client, AUDIENCE, {
        ...OPENING,
        confirmation,
      });

      expect(client.forms).toHaveLength(1);
      const [form] = client.forms;
      expect(form.message).toContain(
        `Ouvrir à toutes les entreprises l'expertise ${SUBJECT_LINES}\u00a0: leurs assistants liront sa version 2.1.`
      );
      expect(form.message).not.toMatch(/sociétés/);
      expect(e.fieldOf(form)).toMatchObject({
        type: 'string',
        title: expect.stringMatching(/ouvrir/i),
      });
      expect(e.choicesOf(form)).toEqual({ yes: 'Oui, ouvrir', no: 'Non' });
      expect(answer).toMatchObject({ audience: 'all', changed: true });
      expect(e.subjectLines().audience).toBe('all');
    });

    it('asks nothing at the first call, which changes nothing', async () => {
      const client = await e.asAuthor(YES);

      const answer = await e.call(client, AUDIENCE, OPENING);

      expect(answer).toMatchObject({
        changed: false,
        confirmation: expect.any(String),
      });
      expect(client.forms).toEqual([]);
    });

    it('writes the form in English for an English account', async () => {
      e.inEnglish(f.ALICE);

      const form = await formOf(OPENING);

      expect(form.message).toContain(
        `Open the expertise ${SUBJECT_LINES} to every company: their assistants will read its version 2.1.`
      );
      expect(e.choicesOf(form)).toEqual({ yes: 'Yes, open', no: 'No' });
    });

    it('writes the form in English for an account without a language', async () => {
      harness.update('users', f.ALICE, { lang: undefined });

      const form = await formOf(OPENING);

      expect(form.message).toMatch(/every company/);
    });

    it("shows the item's pitch, which every company will read", async () => {
      const form = await formOf(OPENING);

      expect(form.message).toContain(
        `Présentation que toutes les entreprises liront\u00a0: «\u00a0What ${SUBJECT_LINES} is for.\u00a0»`
      );
    });

    it("shows the pitch the assistant gave as the assistant's, before the server's facts", async () => {
      const form = await formOf({
        ...OPENING,
        pitch: 'Des objets\n\nqui donnent envie.',
      });

      const written =
        "Écrit par l'assistant\u00a0: «\u00a0Des objets qui donnent envie.\u00a0»";
      expect(form.message).toContain(written);
      expect(form.message.indexOf(written)).toBeLessThan(
        form.message.indexOf('Ouvrir à toutes les entreprises')
      );
    });

    it('names the expertises an opening leaves kept to the platform company', async () => {
      const form = await formOf(SKILL_OPENING);

      expect(form.message).toContain(WRITE_SUBJECT);
      expect(form.message).toContain('1.0');
      expect(form.message).toContain(
        `Restent réservées à l'entreprise plateforme\u00a0: ${SUBJECT_LINES}, ${SPAM_WORDS}.`
      );
    });

    it('names the expertises that open with the skill and apply at once', async () => {
      const form = await formOf({
        ...SKILL_OPENING,
        openExpertiseIds: [SPAM_WORDS, SUBJECT_LINES],
      });

      expect(form.message).toContain(
        `S'ouvrent avec elle, et s'appliquent aussitôt dans l'éditeur de toutes les entreprises\u00a0: ${SPAM_WORDS}, ${SUBJECT_LINES}.`
      );
      expect(form.message).not.toMatch(/Restent réservées/);
    });

    it('tells a skill already open that only opens its expertises', async () => {
      harness.update('skills', taskSkill()._id, { audience: 'all' });

      const form = await formOf({
        ...SKILL_OPENING,
        openExpertiseIds: [SUBJECT_LINES],
      });

      expect(form.message).toContain(
        `La skill ${WRITE_SUBJECT} est déjà ouverte à toutes les entreprises, en version 1.0.`
      );
      expect(form.message).not.toContain('Ouvrir à toutes les entreprises la');
      expect(form.message).toContain("S'ouvrent avec elle");
    });

    it('asks to keep an item to the platform company again, naming the open task skills that lose it', async () => {
      harness.update('expertises', e.subjectLines()._id, { audience: 'all' });
      harness.update('skills', taskSkill()._id, { audience: 'all' });
      const closing = { ...OPENING, audience: 'platform' };

      const form = await formOf(closing);

      expect(form.message).toContain(
        `Réserver à nouveau à l'entreprise plateforme l'expertise ${SUBJECT_LINES} (version 2.1)\u00a0: les autres entreprises ne la liront plus.`
      );
      expect(form.message).toContain(
        `Ces skills ouvertes à toutes les entreprises ne la recevront plus\u00a0: ${WRITE_SUBJECT}.`
      );
      expect(e.choicesOf(form)).toEqual({ yes: 'Oui, réserver', no: 'Non' });
      expect(e.subjectLines().audience).toBe('platform');
    });

    it('says when what the change leaves behind could not be checked', async () => {
      const {
        LePatronSkills,
      } = require('../../../packages/server/common/models.common.js');
      harness.update('expertises', e.subjectLines()._id, { audience: 'all' });
      const closing = { ...OPENING, audience: 'platform' };
      const client = await e.asAuthor(YES);
      const { confirmation } = await e.call(client, AUDIENCE, closing);
      const read = jest
        .spyOn(LePatronSkills, 'aggregate')
        .mockRejectedValue(new Error('unreadable'));
      try {
        await e.call(client, AUDIENCE, { ...closing, confirmation });
      } finally {
        read.mockRestore();
      }

      expect(client.forms[0].message).toContain(
        "Ce que ce changement laisse derrière lui n'a pas pu être vérifié."
      );
    });
  });

  describe('the answer', () => {
    it.each([
      ['answers no', NO],
      ['declines', DECLINE],
      ['cancels', CANCEL],
    ])(
      'opens nothing, and asks no more, when the person %s',
      async (_case, answer) => {
        const client = await e.asAuthor(answer);
        const { confirmation } = await e.call(client, AUDIENCE, OPENING);

        const result = await e.call(client, AUDIENCE, {
          ...OPENING,
          confirmation,
        });

        expect(result).toMatchObject({ changed: false, confirmed: false });
        expect(client.forms).toHaveLength(1);
        expect(e.subjectLines().audience).toBe('platform');
      }
    );

    it('opens nothing on an accepted form without the choice', async () => {
      const client = await e.asAuthor(YES, { manual: true });
      const { asked, again } = await askedBy(client);

      const result = await e.answered(
        client,
        AUDIENCE,
        again,
        asked.requestState,
        {
          action: 'accept',
          content: {},
        }
      );

      expect(harness.answerOf(result)).toMatchObject({ confirmed: false });
      expect(e.subjectLines().audience).toBe('platform');
    });

    it('opens nothing on the key alone for a client that declares the form, and asks on a state of its own', async () => {
      const client = await e.asAuthor(YES, { manual: true });

      const { asked, again } = await askedBy(client);

      expect(asked.resultType).toBe('input_required');
      expect(asked.requestState).toEqual(expect.any(String));
      expect(asked.requestState).not.toBe(again.confirmation);
      expect(e.subjectLines().audience).toBe('platform');
    });

    it('refuses the confirmation key given as the state of the form', async () => {
      const client = await e.asAuthor(YES, { manual: true });
      const { again } = await askedBy(client);

      const result = await e.answered(
        client,
        AUDIENCE,
        again,
        again.confirmation
      );

      expect(harness.answerOf(result).error).toMatch(/confirmation/i);
      expect(e.subjectLines().audience).toBe('platform');
    });

    it('refuses a state changed between the form and the answer', async () => {
      const client = await e.asAuthor(YES, { manual: true });
      const { asked, again } = await askedBy(client);

      const result = await e.answered(
        client,
        AUDIENCE,
        again,
        `${asked.requestState}x`
      );

      expect(harness.answerOf(result).error).toMatch(/confirmation/i);
      expect(e.subjectLines().audience).toBe('platform');
    });

    it('refuses a yes given more than an hour after the check', async () => {
      const client = await e.asAuthor(YES, { manual: true });
      const { asked, again } = await askedBy(client);

      const result = await e.anHourLater(() =>
        e.answered(client, AUDIENCE, again, asked.requestState)
      );

      expect(harness.answerOf(result).error).toMatch(/confirmation/i);
      expect(e.subjectLines().audience).toBe('platform');
    });

    it('answers a no given more than an hour after the check as a no', async () => {
      const client = await e.asAuthor(YES, { manual: true });
      const { asked, again } = await askedBy(client);

      const result = await e.anHourLater(() =>
        e.answered(client, AUDIENCE, again, asked.requestState, NO())
      );

      expect(harness.answerOf(result)).toMatchObject({
        changed: false,
        confirmed: false,
      });
    });
  });
});
