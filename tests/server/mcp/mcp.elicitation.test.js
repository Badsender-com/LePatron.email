/**
 * @jest-environment ./tests/helpers/node-globals-environment.js
 */
'use strict';

// The person confirms in their client what an assistant publishes, opens or
// reports (ADR 0035, epic #1770). A client that declares the form
// elicitation, in the 2026 protocol, shows the person a form the server
// wrote, in the language of their LePatron account, and the server publishes,
// opens or reports only on their yes: the confirmation key, or the user's
// approval, no longer does it alone. Any other client confirms with the key,
// as before.

const harness = require('../../helpers/mcp-harness');
const f = require('../../helpers/mcp-fixtures');

const { YES, NO, DECLINE, CANCEL } = harness;
const WRITE = ['mcp:read', 'skills:write'];
const PUBLISH = 'publish_draft';
const READ_CHECK = 'read_publication_check';
const AUDIENCE = 'set_audience';
const REPORT = 'report_retex';
const SUBJECT_LINES = 'redaction.subject-line'; // 2.1 active, 3.0 draft
const SPAM_WORDS = 'deliverability.spam-words';
const WRITE_SUBJECT = 'redaction.write-subject';
const HOUR_AND_A_BIT = 61 * 60 * 1000;

// A task skill consuming two expertises, both kept to the platform company.
const TASK_SKILL = {
  _id: '507f1f77bcf86cd799439903',
  skillId: WRITE_SUBJECT,
  title: 'Write a subject line',
  pitch: 'Write the subject line of an email.',
  category: 'redaction',
  status: 'ACTIVE',
  audience: 'platform',
  activeVersion: { major: 1, minor: 0 },
  versions: [
    {
      versionMajor: 1,
      versionMinor: 0,
      status: 'ACTIVE',
      nature: 'task',
      procedure: '## Steps\n\n1. Write three subjects.',
      consumedExpertiseIds: [SUBJECT_LINES, SPAM_WORDS],
    },
  ],
};

// The subject line expertise with anchored sections, as the platform writes
// them, in its active version: a divergence is about one of them.
const ANCHORED_BODY =
  '## [length] Length\n\nKeep the subject under 50 characters.\n\n## [tone] Tone\n\nOne promise, no shouting.';
const anchored = (e) =>
  e.expertiseId === SUBJECT_LINES
    ? {
        ...e,
        versions: e.versions.map((v) =>
          v.status === 'ACTIVE' ? { ...v, body: ANCHORED_BODY } : v
        ),
      }
    : e;

const SEED = {
  ...f.SEED,
  // Each with the pitch it opens with (ADR 0031).
  expertises: f.EXPERTISES.map((e) => ({
    ...anchored(e),
    audience: 'platform',
    pitch: `What ${e.expertiseId} is for.`,
  })),
  skills: [...f.SKILLS, TASK_SKILL],
};

// A divergence on the length of a subject line, as an assistant reports it.
const LENGTH_DIVERGENCE = {
  kind: 'divergence',
  about: { kind: 'expertise', id: SUBJECT_LINES },
  section: 'length',
  recommended: 'A subject under 50 characters',
  decided: 'A 62-character subject',
  why: 'In B2B, the longer subject named the product and was opened more',
};

// A major needs its changelog and release notes, as in the back office.
const DRAFT = {
  kind: 'expertise',
  id: SUBJECT_LINES,
  changelog: 'Shorter subjects',
  releaseNotes: 'Les objets raccourcissent.',
};
const OPENING = { kind: 'expertise', id: SUBJECT_LINES, audience: 'all' };

const subjectLines = () =>
  harness.stored('expertises').find((e) => e.expertiseId === SUBJECT_LINES);
const versionOf = (doc, major, minor) =>
  doc.versions.find(
    (v) => v.versionMajor === major && v.versionMinor === minor
  );
const inEnglish = (userId) => harness.update('users', userId, { lang: 'en' });

const call = async (client, name, args) =>
  harness.answerOf(await client.callTool({ name, arguments: args }));
// A call of a client answering no form by itself: what the server asked, or
// what the tool answered.
const callManually = (client, name, args, more = {}) =>
  client.callTool(
    { name, arguments: args, ...more },
    { allowInputRequired: true }
  );
// The call again, with the person's answer and the state the test chooses.
const answered = (client, name, args, requestState, answer = YES()) =>
  callManually(client, name, args, {
    inputResponses: { confirmation: answer },
    requestState,
  });

// The form's one field: a yes-or-no question.
const fieldOf = (form) => form.requestedSchema.properties.confirm;

// A super admin managing the platform, in the 2026 protocol, whose client
// answers each form with `answer`.
const asAuthor = (answer, options = {}) =>
  harness.connectModernAs(f.ALICE, {
    group: f.PLATFORM_GROUP,
    scopes: WRITE,
    ...(answer && { elicitation: answer }),
    ...options,
  });
// A regular user of a client company, in the 2026 protocol.
const asClient = (answer, options = {}) =>
  harness.connectModernAs(f.FRANK, {
    ...(answer && { elicitation: answer }),
    ...options,
  });
// A client company that allows retex, reading the subject line expertise.
const allowRetex = () => {
  harness.update('groups', f.CLIENT_GROUP, { allowRetex: true });
  harness.update('expertises', subjectLines()._id, { audience: 'all' });
};

describe('the person confirms in their client (ADR 0035)', () => {
  beforeEach(() => harness.seed(SEED));
  afterEach(() => harness.disconnect());

  // The server warms up once: the first call of a test file loads it.
  beforeAll(async () => {
    harness.seed(SEED);
    await (await asAuthor()).listTools();
    await harness.disconnect();
  }, 30000);

  describe('the confirmation key without the form', () => {
    it('opens on the key for a 2026 client that does not declare the form elicitation', async () => {
      const client = await asAuthor();
      const { confirmation } = await call(client, AUDIENCE, OPENING);

      const answer = await call(client, AUDIENCE, {
        ...OPENING,
        confirmation,
      });

      expect(answer).toMatchObject({ audience: 'all', changed: true });
      expect(subjectLines().audience).toBe('all');
    });

    it('publishes on the key for a 2026 client that does not declare the form elicitation', async () => {
      const client = await asAuthor();
      const { confirmation } = await call(client, PUBLISH, DRAFT);

      const answer = await call(client, PUBLISH, { ...DRAFT, confirmation });

      expect(answer).toMatchObject({ version: '3.0', published: true });
      expect(subjectLines().activeVersion).toEqual({ major: 3, minor: 0 });
    });

    it('publishes and opens on the key in the 2025 protocol, even for a client that declares the form', async () => {
      const client = await harness.connectAs(f.ALICE, {
        group: f.PLATFORM_GROUP,
        scopes: WRITE,
        elicitation: YES,
      });
      const check = await call(client, PUBLISH, DRAFT);
      const published = await call(client, PUBLISH, {
        ...DRAFT,
        confirmation: check.confirmation,
      });
      const opening = await call(client, AUDIENCE, OPENING);
      const opened = await call(client, AUDIENCE, {
        ...OPENING,
        confirmation: opening.confirmation,
      });

      expect(published.published).toBe(true);
      expect(opened.audience).toBe('all');
      expect(client.forms).toEqual([]);
    });

    it("keeps a client user's retex on their approval, for a client without the form", async () => {
      allowRetex();

      const answer = await call(await asClient(), REPORT, {
        ...LENGTH_DIVERGENCE,
        approvedByUser: true,
      });

      expect(answer).toEqual({ kept: true, retexId: expect.any(String) });
    });
  });

  // Turned on by #1772 (opening to every company is confirmed in a form)
  describe.skip('the opening confirmed in a form', () => {
    it('answers a form at the second call, in French, and opens on the yes', async () => {
      const client = await asAuthor(YES);
      const { confirmation } = await call(client, AUDIENCE, OPENING);

      const answer = await call(client, AUDIENCE, {
        ...OPENING,
        confirmation,
      });

      expect(client.forms).toHaveLength(1);
      const [form] = client.forms;
      expect(form.message).toContain(SUBJECT_LINES);
      expect(form.message).toContain('2.1');
      expect(form.message).toMatch(/toutes les sociétés/i);
      expect(fieldOf(form)).toMatchObject({
        type: 'boolean',
        title: expect.stringMatching(/ouvrir/i),
      });
      expect(answer).toMatchObject({ audience: 'all', changed: true });
      expect(subjectLines().audience).toBe('all');
    });

    it('asks nothing at the first call, which changes nothing', async () => {
      const client = await asAuthor(YES);

      const answer = await call(client, AUDIENCE, OPENING);

      expect(answer).toMatchObject({
        changed: false,
        confirmation: expect.any(String),
      });
      expect(client.forms).toEqual([]);
    });

    it('writes the form in English for an English account', async () => {
      inEnglish(f.ALICE);
      const client = await asAuthor(YES);
      const { confirmation } = await call(client, AUDIENCE, OPENING);

      await call(client, AUDIENCE, { ...OPENING, confirmation });

      const [form] = client.forms;
      expect(form.message).toMatch(/every company/i);
      expect(fieldOf(form).title).toMatch(/open/i);
    });

    it('names in the form the expertises an opening leaves kept to the platform company', async () => {
      const client = await asAuthor(YES);
      const args = { kind: 'skill', id: WRITE_SUBJECT, audience: 'all' };
      const { confirmation } = await call(client, AUDIENCE, args);

      await call(client, AUDIENCE, { ...args, confirmation });

      const [form] = client.forms;
      expect(form.message).toContain(WRITE_SUBJECT);
      expect(form.message).toContain('1.0');
      expect(form.message).toContain(SUBJECT_LINES);
      expect(form.message).toContain(SPAM_WORDS);
    });

    it.each([
      ['answers no', NO],
      ['declines', DECLINE],
      ['cancels', CANCEL],
    ])(
      'opens nothing, and asks no more, when the person %s',
      async (_case, answer) => {
        const client = await asAuthor(answer);
        const { confirmation } = await call(client, AUDIENCE, OPENING);

        const result = await call(client, AUDIENCE, {
          ...OPENING,
          confirmation,
        });

        expect(result).toMatchObject({ changed: false, confirmed: false });
        expect(client.forms).toHaveLength(1);
        expect(subjectLines().audience).toBe('platform');
      }
    );

    it('opens nothing on the key alone for a client that declares the form', async () => {
      const client = await asAuthor(YES, { manual: true });
      const { confirmation } = await call(client, AUDIENCE, OPENING);

      const result = await callManually(client, AUDIENCE, {
        ...OPENING,
        confirmation,
      });

      expect(result.resultType).toBe('input_required');
      expect(result.requestState).toBe(confirmation);
      expect(subjectLines().audience).toBe('platform');
    });

    it('refuses a state changed between the form and the answer', async () => {
      const client = await asAuthor(YES, { manual: true });
      const { confirmation } = await call(client, AUDIENCE, OPENING);
      const args = { ...OPENING, confirmation };
      const asked = await callManually(client, AUDIENCE, args);

      const result = await answered(
        client,
        AUDIENCE,
        args,
        `${asked.requestState}x`
      );

      expect(harness.answerOf(result).error).toMatch(/confirmation/i);
      expect(subjectLines().audience).toBe('platform');
    });

    it('refuses a yes given more than an hour after the check', async () => {
      const client = await asAuthor(YES, { manual: true });
      const { confirmation } = await call(client, AUDIENCE, OPENING);
      const args = { ...OPENING, confirmation };
      const asked = await callManually(client, AUDIENCE, args);
      const later = Date.now() + HOUR_AND_A_BIT;
      const clock = jest.spyOn(Date, 'now').mockReturnValue(later);
      try {
        const result = await answered(
          client,
          AUDIENCE,
          args,
          asked.requestState
        );

        expect(harness.answerOf(result).error).toMatch(/confirmation/i);
        expect(subjectLines().audience).toBe('platform');
      } finally {
        clock.mockRestore();
      }
    });
  });

  // Turned on by #1773 (publishing a draft is confirmed in a form)
  describe.skip('the publication confirmed in a form', () => {
    it('answers a form at the second call, in French, and publishes on the yes', async () => {
      const client = await asAuthor(YES);
      const { confirmation } = await call(client, PUBLISH, DRAFT);

      const answer = await call(client, PUBLISH, { ...DRAFT, confirmation });

      expect(client.forms).toHaveLength(1);
      const [form] = client.forms;
      expect(form.message).toContain(SUBJECT_LINES);
      expect(form.message).toContain('3.0');
      expect(form.message).toContain(DRAFT.releaseNotes);
      expect(form.message).toMatch(/cas de test/i);
      expect(fieldOf(form)).toMatchObject({
        type: 'boolean',
        title: expect.stringMatching(/publier/i),
      });
      expect(answer).toMatchObject({ version: '3.0', published: true });
      expect(subjectLines().activeVersion).toEqual({ major: 3, minor: 0 });
    });

    it('asks nothing at the first call, which publishes nothing', async () => {
      const client = await asAuthor(YES);

      const answer = await call(client, PUBLISH, DRAFT);

      expect(answer).toMatchObject({
        published: false,
        status: 'done',
        confirmation: expect.any(String),
      });
      expect(client.forms).toEqual([]);
    });

    it('writes the form in English for an English account', async () => {
      inEnglish(f.ALICE);
      const client = await asAuthor(YES);
      const { confirmation } = await call(client, PUBLISH, DRAFT);

      await call(client, PUBLISH, { ...DRAFT, confirmation });

      const [form] = client.forms;
      expect(form.message).toMatch(/test cases?/i);
      // The release note stays in French, as the skills are.
      expect(form.message).toContain(DRAFT.releaseNotes);
      expect(fieldOf(form).title).toMatch(/publish/i);
    });

    it.each([
      ['answers no', NO],
      ['declines', DECLINE],
      ['cancels', CANCEL],
    ])(
      'publishes nothing, and asks no more, when the person %s',
      async (_case, answer) => {
        const client = await asAuthor(answer);
        const { confirmation } = await call(client, PUBLISH, DRAFT);

        const result = await call(client, PUBLISH, { ...DRAFT, confirmation });

        expect(result).toMatchObject({ published: false, confirmed: false });
        expect(client.forms).toHaveLength(1);
        expect(subjectLines().activeVersion).toEqual({ major: 2, minor: 1 });
        expect(versionOf(subjectLines(), 3, 0).status).toBe('DRAFT');
      }
    );

    it('publishes nothing on the key alone for a client that declares the form', async () => {
      const client = await asAuthor(YES, { manual: true });
      const { confirmation } = await call(client, PUBLISH, DRAFT);

      const result = await callManually(client, PUBLISH, {
        ...DRAFT,
        confirmation,
      });

      expect(result.resultType).toBe('input_required');
      expect(result.requestState).toBe(confirmation);
      expect(subjectLines().activeVersion).toEqual({ major: 2, minor: 1 });
    });

    it('refuses a state changed between the form and the answer', async () => {
      const client = await asAuthor(YES, { manual: true });
      const { confirmation } = await call(client, PUBLISH, DRAFT);
      const args = { ...DRAFT, confirmation };
      const asked = await callManually(client, PUBLISH, args);

      const result = await answered(
        client,
        PUBLISH,
        args,
        `${asked.requestState}x`
      );

      expect(harness.answerOf(result).error).toMatch(/confirmation/i);
      expect(subjectLines().activeVersion).toEqual({ major: 2, minor: 1 });
    });

    it('refuses a yes given more than an hour after the check', async () => {
      const client = await asAuthor(YES, { manual: true });
      const { confirmation } = await call(client, PUBLISH, DRAFT);
      const args = { ...DRAFT, confirmation };
      const asked = await callManually(client, PUBLISH, args);
      const later = Date.now() + HOUR_AND_A_BIT;
      const clock = jest.spyOn(Date, 'now').mockReturnValue(later);
      try {
        const result = await answered(
          client,
          PUBLISH,
          args,
          asked.requestState
        );

        expect(harness.answerOf(result).error).toMatch(/confirmation/i);
        expect(subjectLines().activeVersion).toEqual({ major: 2, minor: 1 });
      } finally {
        clock.mockRestore();
      }
    });

    // The publication check runs on the server (ADR 0019): read again, it
    // never leads to a write, so it never asks.
    it('never asks while the check is read again', async () => {
      const publication = require('../../../packages/server/ai-skill/services/skills-publication.service.js');
      const guardRuns = require('../../../packages/server/ai-skill/services/guard-runs.js');
      const plan = jest
        .spyOn(publication, 'planPublication')
        .mockResolvedValue({
          usedBy: [{ featureType: 'subject_generation' }],
          calls: 4,
          missing: [],
        });
      const real = publication.guardPublication;
      let replayed;
      const replay = jest
        .spyOn(publication, 'guardPublication')
        .mockImplementation(
          (...args) =>
            new Promise((resolve) => {
              replayed = () => resolve(real(...args));
            })
        );
      try {
        const client = await asAuthor(YES);
        const { guardId } = await call(client, PUBLISH, DRAFT);
        const running = await call(client, READ_CHECK, { guardId });
        replayed();
        await guardRuns.guardRunsSettled();

        const done = await call(client, READ_CHECK, { guardId });

        expect(running.status).toBe('running');
        expect(done).toMatchObject({
          status: 'done',
          confirmation: expect.any(String),
        });
        expect(client.forms).toEqual([]);
        expect(subjectLines().activeVersion).toEqual({ major: 2, minor: 1 });
      } finally {
        plan.mockRestore();
        replay.mockRestore();
      }
    });
  });

  // Turned on by #1774 (the user approves their retex in a form)
  describe.skip('the retex approved in a form', () => {
    beforeEach(() => allowRetex());

    it('answers a form at the first call, in French, and keeps the retex on the yes', async () => {
      const client = await asClient(YES);

      const answer = await call(client, REPORT, LENGTH_DIVERGENCE);

      expect(client.forms).toHaveLength(1);
      const [form] = client.forms;
      expect(form.message).toContain(SUBJECT_LINES);
      expect(form.message).toContain(LENGTH_DIVERGENCE.decided);
      expect(form.message).toContain(LENGTH_DIVERGENCE.why);
      expect(fieldOf(form)).toMatchObject({
        type: 'boolean',
        title: expect.stringMatching(/envoyer/i),
      });
      expect(answer).toEqual({ kept: true, retexId: expect.any(String) });
      expect(harness.stored('retex')).toHaveLength(1);
    });

    it('writes the form in English for an English account', async () => {
      inEnglish(f.FRANK);
      const client = await asClient(YES);

      await call(client, REPORT, LENGTH_DIVERGENCE);

      expect(fieldOf(client.forms[0]).title).toMatch(/send/i);
    });

    it.each([
      ['answers no', NO],
      ['declines', DECLINE],
      ['cancels', CANCEL],
    ])(
      'keeps nothing, counted as dropped for approval, when the person %s',
      async (_case, answer) => {
        const client = await asClient(answer);

        const result = await call(client, REPORT, {
          ...LENGTH_DIVERGENCE,
          approvedByUser: true,
        });

        expect(result).toEqual({ kept: false, reason: 'approval' });
        expect(client.forms).toHaveLength(1);
        expect(harness.stored('retex')).toEqual([]);
      }
    );

    it("keeps nothing on the user's approval alone for a client that declares the form", async () => {
      const client = await asClient(YES, { manual: true });

      const result = await callManually(client, REPORT, {
        ...LENGTH_DIVERGENCE,
        approvedByUser: true,
      });

      expect(result.resultType).toBe('input_required');
      expect(harness.stored('retex')).toEqual([]);
    });

    it('refuses a retex changed between the form and the answer', async () => {
      const client = await asClient(YES, { manual: true });
      const asked = await callManually(client, REPORT, LENGTH_DIVERGENCE);

      const result = await answered(
        client,
        REPORT,
        { ...LENGTH_DIVERGENCE, why: 'Another reason the person never read' },
        asked.requestState
      );

      expect(harness.answerOf(result).error).toMatch(/confirmation/i);
      expect(harness.stored('retex')).toEqual([]);
    });

    it('refuses a yes given more than an hour after the form', async () => {
      const client = await asClient(YES, { manual: true });
      const asked = await callManually(client, REPORT, LENGTH_DIVERGENCE);
      const later = Date.now() + HOUR_AND_A_BIT;
      const clock = jest.spyOn(Date, 'now').mockReturnValue(later);
      try {
        const result = await answered(
          client,
          REPORT,
          LENGTH_DIVERGENCE,
          asked.requestState
        );

        expect(harness.answerOf(result).error).toMatch(/confirmation/i);
        expect(harness.stored('retex')).toEqual([]);
      } finally {
        clock.mockRestore();
      }
    });

    it('never asks a user whose company does not allow retex', async () => {
      harness.update('groups', f.CLIENT_GROUP, { allowRetex: false });
      const client = await asClient(YES);

      const answer = await call(client, REPORT, LENGTH_DIVERGENCE);

      expect(answer).toEqual({ kept: false, reason: 'company' });
      expect(client.forms).toEqual([]);
    });

    it("keeps a super admin's retex without a form", async () => {
      const client = await asAuthor(YES);

      const answer = await call(client, REPORT, LENGTH_DIVERGENCE);

      expect(answer.kept).toBe(true);
      expect(client.forms).toEqual([]);
    });
  });
});
