/**
 * @jest-environment ./tests/helpers/node-globals-environment.js
 */
'use strict';

// The person confirms in their client what an assistant publishes (ADR
// 0035, epic #1770). A client that declares the form elicitation, in the
// 2026 protocol, shows the person a form the server wrote, in the language
// of their LePatron account, and the server publishes only on their yes: the
// confirmation key no longer does it alone. Their no is kept with the
// version, as the back office keeps a cancellation. Any other client
// confirms with the key, as before.

const harness = require('../../helpers/mcp-harness');
const f = require('../../helpers/mcp-fixtures');
const e = require('../../helpers/mcp-elicitation');
const publication = require('../../../packages/server/ai-skill/services/skills-publication.service.js');
const guardRuns = require('../../../packages/server/ai-skill/services/guard-runs.js');
const {
  issueGuardKey,
} = require('../../../packages/server/ai-skill/services/guard-key.js');

const { YES, NO, DECLINE, CANCEL } = harness;
const { SUBJECT_LINES, DRAFT } = e;
const PUBLISH = 'publish_draft';
const READ_CHECK = 'read_publication_check';

const published = () => e.subjectLines().activeVersion;
const draft = () => e.versionOf(e.subjectLines(), 3, 0);
const STILL_PUBLISHED = { major: 2, minor: 1 };

// The form a client that answers by itself was shown at the second call.
async function formOf(args = DRAFT) {
  const client = await e.asAuthor(YES);
  const { confirmation } = await e.call(client, PUBLISH, args);
  await e.call(client, PUBLISH, { ...args, confirmation });
  return client.forms[0];
}

// The second call of a client that lets the test answer the form.
async function askedBy(client) {
  const { confirmation } = await e.call(client, PUBLISH, DRAFT);
  const again = { ...DRAFT, confirmation };
  return { asked: await e.callManually(client, PUBLISH, again), again };
}

// A replay of the guard that showed these cases, past its cap and without
// some feature skills' cases, as the key of the guard carries it.
function replayed(guard) {
  return jest
    .spyOn(publication, 'guardPublication')
    .mockImplementation(async ({ kind, id, version }, user, { terms }) => {
      const { updatedAt } = draft();
      return {
        usedBy: [],
        calls: guard.cases.length,
        maxCalls: guard.cases.length,
        ...guard,
        key: issueGuardKey(
          { targets: [{ kind, id, version, updatedAt }], guard, terms },
          user
        ),
      };
    });
}

const replay = (before, after, contractAfter = true) => ({
  skillId: 'redaction.subject-ideas',
  name: 'A case',
  input: {},
  before,
  after,
  contract: { before: true, after: contractAfter },
});

describe('the publication confirmed in a form (ADR 0035)', () => {
  beforeAll(() => e.warmUp(), 30000);
  beforeEach(() => harness.seed(e.SEED));
  afterEach(() => harness.disconnect());

  describe('the confirmation key without the form', () => {
    it('publishes on the key for a 2026 client that does not declare the form elicitation', async () => {
      const client = await e.asAuthor();
      const { confirmation } = await e.call(client, PUBLISH, DRAFT);

      const answer = await e.call(client, PUBLISH, { ...DRAFT, confirmation });

      expect(answer).toMatchObject({ version: '3.0', published: true });
      expect(published()).toEqual({ major: 3, minor: 0 });
    });

    it('publishes on the key for a client that declares the elicitation by URL only', async () => {
      const client = await e.asAuthor(null, {
        elicitationModes: { url: {} },
      });
      const { confirmation } = await e.call(client, PUBLISH, DRAFT);

      const answer = await e.call(client, PUBLISH, { ...DRAFT, confirmation });

      expect(answer.published).toBe(true);
      expect(client.forms).toEqual([]);
    });

    it('publishes on the key in the 2025 protocol, even for a client that declares the form', async () => {
      const client = await harness.connectAs(f.ALICE, {
        group: f.PLATFORM_GROUP,
        scopes: ['mcp:read', 'skills:write'],
        elicitation: YES,
      });
      const { confirmation } = await e.call(client, PUBLISH, DRAFT);

      const answer = await e.call(client, PUBLISH, { ...DRAFT, confirmation });

      expect(answer.published).toBe(true);
      expect(client.forms).toEqual([]);
    });

    it('publishes nothing on a no sent by a client that declares no form', async () => {
      const client = await e.asAuthor(null, { manual: true });
      const { confirmation } = await e.call(client, PUBLISH, DRAFT);

      const result = await e.answered(
        client,
        PUBLISH,
        { ...DRAFT, confirmation },
        undefined,
        DECLINE()
      );

      expect(harness.answerOf(result)).toMatchObject({
        published: false,
        confirmed: false,
      });
      expect(published()).toEqual(STILL_PUBLISHED);
    });
  });

  describe('the form', () => {
    it('answers a form at the second call, in French, and publishes on the yes', async () => {
      const client = await e.asAuthor(YES);
      const { confirmation } = await e.call(client, PUBLISH, DRAFT);

      const answer = await e.call(client, PUBLISH, { ...DRAFT, confirmation });

      expect(client.forms).toHaveLength(1);
      const [form] = client.forms;
      expect(form.message).toContain(
        `Publier la version 3.0 de l'expertise ${SUBJECT_LINES}\u00a0: les fonctionnalités de LePatron la liront aussitôt.`
      );
      expect(form.message).toMatch(
        /Cas de test\u00a0: \d+ rejoués, \d+ en échec, \d+ diffèrent\./
      );
      expect(e.choicesOf(form)).toEqual({ yes: 'Oui, publier', no: 'Non' });
      expect(answer).toMatchObject({ version: '3.0', published: true });
      expect(published()).toEqual({ major: 3, minor: 0 });
    });

    it('asks nothing at the first call, which publishes nothing', async () => {
      const client = await e.asAuthor(YES);

      const answer = await e.call(client, PUBLISH, DRAFT);

      expect(answer).toMatchObject({
        published: false,
        status: 'done',
        confirmation: expect.any(String),
      });
      expect(client.forms).toEqual([]);
    });

    it('writes the form in English for an English account, the release note as written', async () => {
      e.inEnglish(f.ALICE);

      const form = await formOf();

      expect(form.message).toContain(
        `Publish version 3.0 of the expertise ${SUBJECT_LINES}: LePatron features will read it at once.`
      );
      expect(form.message).toContain(
        `Release note\nWritten by the assistant: "${DRAFT.releaseNotes}"`
      );
      expect(e.choicesOf(form)).toEqual({ yes: 'Yes, publish', no: 'No' });
    });

    it("shows the release note as the assistant's, on one line, before the server's facts", async () => {
      const form = await formOf({
        ...DRAFT,
        releaseNotes: 'Les objets\n\nraccourcissent.',
      });

      const written =
        "Note de version\nÉcrit par l'assistant\u00a0: «\u00a0Les objets raccourcissent.\u00a0»";
      expect(form.message).toContain(written);
      expect(form.message.indexOf(written)).toBeLessThan(
        form.message.indexOf('Publier la version')
      );
    });

    it('shows the pitch of the item', async () => {
      const form = await formOf();

      expect(form.message).toContain(
        `Présentation\u00a0: «\u00a0What ${SUBJECT_LINES} is for.\u00a0»`
      );
    });

    it('counts the cases replayed, failing and differing, and tells those not replayed and the skills without a case', async () => {
      const guard = replayed({
        cases: [
          replay({ output: { text: 'a' } }, { output: { text: 'a' } }),
          replay({ output: { text: 'a' } }, { output: { text: 'b' } }),
          replay({ output: { text: 'a' } }, { error: 'CALL_FAILED' }),
        ],
        missing: ['redaction.preheader-ideas'],
        notReplayed: 2,
      });
      try {
        const form = await formOf();

        expect(form.message).toContain(
          'Cas de test\u00a0: 3 rejoués, 1 en échec, 1 diffèrent.'
        );
        expect(form.message).toContain('Cas de test non rejoués\u00a0: 2.');
        expect(form.message).toContain(
          'Skills de fonctionnalité sans cas de test\u00a0: redaction.preheader-ideas.'
        );
      } finally {
        guard.mockRestore();
      }
    });

    it('tells what the publication warns of as sentences, a code it does not know as it is', async () => {
      const warned = jest
        .spyOn(publication, 'consumedWarningsOf')
        .mockResolvedValue([
          {
            code: 'CONSUMED_EXPERTISES_PLATFORM_ONLY',
            expertiseIds: ['deliverability.spam-words'],
          },
          { code: 'SOMETHING_NEW', expertiseIds: [] },
        ]);
      try {
        const form = await formOf();

        expect(form.message).toContain(
          "Ces expertises consommées sont réservées à l'entreprise plateforme\u00a0: deliverability.spam-words. Les assistants des autres entreprises suivent cette skill sans elles."
        );
        expect(form.message).toContain(
          'La publication avertit\u00a0: SOMETHING_NEW.'
        );
      } finally {
        warned.mockRestore();
      }
    });
  });

  describe('the answer', () => {
    it.each([
      ['answers no', NO],
      ['declines', DECLINE],
      ['cancels', CANCEL],
    ])(
      'publishes nothing, asks no more, and keeps the cancellation when the person %s',
      async (_case, answer) => {
        const client = await e.asAuthor(answer);
        const { confirmation } = await e.call(client, PUBLISH, DRAFT);
        const before = { ...draft(), guardHistory: undefined };

        const result = await e.call(client, PUBLISH, {
          ...DRAFT,
          confirmation,
        });

        expect(result).toMatchObject({ published: false, confirmed: false });
        expect(client.forms).toHaveLength(1);
        expect(published()).toEqual(STILL_PUBLISHED);
        expect(draft()).toMatchObject({
          status: 'DRAFT',
          body: before.body,
          guardHistory: [
            expect.objectContaining({
              decision: 'cancelled',
              application: 'test-client',
            }),
          ],
        });
      }
    );

    it('publishes nothing on an accepted form without the choice', async () => {
      const client = await e.asAuthor(YES, { manual: true });
      const { asked, again } = await askedBy(client);

      const result = await e.answered(
        client,
        PUBLISH,
        again,
        asked.requestState,
        { action: 'accept', content: {} }
      );

      expect(harness.answerOf(result)).toMatchObject({ confirmed: false });
      expect(published()).toEqual(STILL_PUBLISHED);
    });

    it('publishes nothing on the key alone for a client that declares the form, and asks on a state of its own', async () => {
      const client = await e.asAuthor(YES, { manual: true });

      const { asked, again } = await askedBy(client);

      expect(asked.resultType).toBe('input_required');
      expect(asked.requestState).toEqual(expect.any(String));
      expect(asked.requestState).not.toBe(again.confirmation);
      expect(published()).toEqual(STILL_PUBLISHED);
    });

    it('refuses the confirmation key given as the state of the form', async () => {
      const client = await e.asAuthor(YES, { manual: true });
      const { again } = await askedBy(client);

      const result = await e.answered(
        client,
        PUBLISH,
        again,
        again.confirmation
      );

      expect(harness.answerOf(result).error).toMatch(/confirmation/i);
      expect(published()).toEqual(STILL_PUBLISHED);
    });

    it('refuses a state changed between the form and the answer', async () => {
      const client = await e.asAuthor(YES, { manual: true });
      const { asked, again } = await askedBy(client);

      const result = await e.answered(
        client,
        PUBLISH,
        again,
        `${asked.requestState}x`
      );

      expect(harness.answerOf(result).error).toMatch(/confirmation/i);
      expect(published()).toEqual(STILL_PUBLISHED);
    });

    // Its code is a label: never carried as data the assistant would parse.
    it('ends the refusal of a state with its code, and nothing else', async () => {
      const client = await e.asAuthor(YES, { manual: true });
      const { asked, again } = await askedBy(client);

      const result = await e.answered(
        client,
        PUBLISH,
        again,
        `${asked.requestState}x`
      );

      const { error } = harness.answerOf(result);
      expect(error).toMatch(
        /expired: call publish_draft again.* Code: INVALID_CONFIRMATION\.$/
      );
      expect(error).not.toMatch(/[{}]/);
    });

    it('refuses a yes given more than an hour after the check', async () => {
      const client = await e.asAuthor(YES, { manual: true });
      const { asked, again } = await askedBy(client);

      const result = await e.anHourLater(() =>
        e.answered(client, PUBLISH, again, asked.requestState)
      );

      expect(harness.answerOf(result).error).toMatch(/confirmation/i);
      expect(published()).toEqual(STILL_PUBLISHED);
    });

    it('answers a no given more than an hour after the check as a no, and keeps nothing of it', async () => {
      const client = await e.asAuthor(YES, { manual: true });
      const { asked, again } = await askedBy(client);

      const result = await e.anHourLater(() =>
        e.answered(client, PUBLISH, again, asked.requestState, NO())
      );

      expect(harness.answerOf(result)).toMatchObject({
        published: false,
        confirmed: false,
      });
      expect(draft().guardHistory || []).toEqual([]);
    });

    // The publication check runs on the server (ADR 0019): read again, it
    // never leads to a write, so it never asks.
    it('never asks while the check is read again', async () => {
      const plan = jest
        .spyOn(publication, 'planPublication')
        .mockResolvedValue({
          usedBy: [{ featureType: 'subject_generation' }],
          calls: 4,
          missing: [],
        });
      const real = publication.guardPublication;
      let finish;
      const guard = jest
        .spyOn(publication, 'guardPublication')
        .mockImplementation(
          (...args) =>
            new Promise((resolve) => {
              finish = () => resolve(real(...args));
            })
        );
      try {
        const client = await e.asAuthor(YES);
        const { guardId } = await e.call(client, PUBLISH, DRAFT);
        const running = await e.call(client, READ_CHECK, { guardId });
        finish();
        await guardRuns.guardRunsSettled();

        const done = await e.call(client, READ_CHECK, { guardId });

        expect(running.status).toBe('running');
        expect(done).toMatchObject({
          status: 'done',
          confirmation: expect.any(String),
        });
        expect(client.forms).toEqual([]);
        expect(published()).toEqual(STILL_PUBLISHED);
      } finally {
        plan.mockRestore();
        guard.mockRestore();
      }
    });
  });
});
