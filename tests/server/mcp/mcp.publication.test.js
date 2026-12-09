/**
 * @jest-environment ./tests/helpers/node-globals-environment.js
 */
'use strict';

// Publishing and opening from an assistant (ADR 0019, epic #1422, amending
// ADR 0014): a token with the skills:write scope, held by someone who may
// manage the platform, publishes a draft and opens or closes an audience, each
// in two calls: the first changes nothing and answers what will change (the
// guard, or what clients will read) with a key, the second applies the change
// on that key. A draft is never opened to clients.

// The subject expertise of the fixtures matches text generation's filter
// (ADR 0016): these tests are about publishing an expertise no feature uses,
// so text generation's manifest stays out.
jest.mock(
  '../../../packages/server/ai-skill/services/manifest-registry.js',
  () => {
    const actual = jest.requireActual(
      '../../../packages/server/ai-skill/services/manifest-registry.js'
    );
    return {
      ...actual,
      listManifests: () =>
        actual
          .listManifests()
          .filter((manifest) => manifest.featureType !== 'text_generation'),
    };
  }
);

const harness = require('../../helpers/mcp-harness');
const f = require('../../helpers/mcp-fixtures');

const WRITE = ['mcp:read', 'skills:write'];
const SUBJECT_LINES = 'redaction.subject-line'; // 2.1 active, 3.0 draft
const DARK_MODE = 'design.dark-mode'; // never published
const PUBLISH = 'publish_draft';
const READ_CHECK = 'read_publication_check';
const AUDIENCE = 'set_audience';

// Another super admin, for a key or a check that is not theirs.
const OLGA = '507f1f77bcf86cd79943910f';
const SEED = {
  ...f.SEED,
  users: [
    ...f.SEED.users,
    {
      ...f.SEED.users.find((u) => u._id === f.ALICE),
      _id: OLGA,
      name: 'Olga',
      email: 'olga@example.test',
    },
  ],
  // Each with the pitch it opens with (ADR 0031).
  expertises: f.EXPERTISES.map((e) => ({
    ...e,
    audience: 'platform',
    pitch: `What ${e.expertiseId} is for.`,
  })),
};

const subjectLines = () =>
  harness.stored('expertises').find((e) => e.expertiseId === SUBJECT_LINES);
const versionOf = (doc, major, minor) =>
  doc.versions.find(
    (v) => v.versionMajor === major && v.versionMinor === minor
  );

describe('publishing and opening from an assistant', () => {
  beforeEach(() => harness.seed(SEED));
  afterEach(() => harness.disconnect());

  const asAuthor = () =>
    harness.connectAs(f.ALICE, { group: f.PLATFORM_GROUP, scopes: WRITE });
  const call = async (client, name, args) =>
    harness.answerOf(await client.callTool({ name, arguments: args }));
  const toolsOf = async (client) => (await client.listTools()).tools;

  // Turned on by #1434 (opening and closing an audience from an assistant)
  describe('the audience', () => {
    it('is changed by a tool listed only with the skills:write scope', async () => {
      const reader = await harness.connectAs(f.ALICE, {
        group: f.PLATFORM_GROUP,
      });

      expect((await toolsOf(reader)).map((t) => t.name)).not.toContain(
        AUDIENCE
      );
      expect((await toolsOf(await asAuthor())).map((t) => t.name)).toContain(
        AUDIENCE
      );
    });

    it('is a destructive tool, every parameter described', async () => {
      const tool = (await toolsOf(await asAuthor())).find(
        (t) => t.name === AUDIENCE
      );

      expect(tool.annotations).toMatchObject({
        readOnlyHint: false,
        destructiveHint: true,
        openWorldHint: false,
      });
      Object.values(tool.inputSchema.properties).forEach((property) =>
        expect(property.description).toEqual(expect.any(String))
      );
    });

    it('changes nothing at the first call, and answers what clients will read with a key', async () => {
      const answer = await call(await asAuthor(), AUDIENCE, {
        kind: 'expertise',
        id: SUBJECT_LINES,
        audience: 'all',
      });

      expect(answer).toMatchObject({
        id: SUBJECT_LINES,
        audience: 'all',
        clientsRead: '2.1',
        changed: false,
        confirmation: expect.any(String),
      });
      expect(subjectLines().audience).toBe('platform');
    });

    it('opens an active expertise to every company on the key of the change checked', async () => {
      const client = await asAuthor();
      const { confirmation } = await call(client, AUDIENCE, {
        kind: 'expertise',
        id: SUBJECT_LINES,
        audience: 'all',
      });

      const answer = await call(client, AUDIENCE, {
        kind: 'expertise',
        id: SUBJECT_LINES,
        audience: 'all',
        confirmation,
      });

      expect(answer).toMatchObject({
        id: SUBJECT_LINES,
        audience: 'all',
        clientsRead: '2.1',
        changed: true,
      });
      expect(subjectLines().audience).toBe('all');
    });

    it('closes it back to the platform company, in two steps too', async () => {
      const client = await asAuthor();
      const change = async (audience) => {
        const { confirmation } = await call(client, AUDIENCE, {
          kind: 'expertise',
          id: SUBJECT_LINES,
          audience,
        });
        return call(client, AUDIENCE, {
          kind: 'expertise',
          id: SUBJECT_LINES,
          audience,
          confirmation,
        });
      };
      await change('all');

      const answer = await change('platform');

      expect(answer).toMatchObject({ audience: 'platform', changed: true });
      expect(subjectLines().audience).toBe('platform');
    });

    // Opened then closed again meanwhile, by another conversation: the
    // audience is back as it was, the item is not.
    it('refuses a key when the item changed after the check, even back to the same audience', async () => {
      const client = await asAuthor();
      const opening = { kind: 'expertise', id: SUBJECT_LINES, audience: 'all' };
      const { confirmation } = await call(client, AUDIENCE, opening);
      const change = async (audience) => {
        const args = { ...opening, audience };
        const check = await call(client, AUDIENCE, args);
        return call(client, AUDIENCE, {
          ...args,
          confirmation: check.confirmation,
        });
      };
      await change('all');
      await change('platform');

      const answer = await call(client, AUDIENCE, {
        ...opening,
        confirmation,
      });

      expect(answer.error).toMatch(/changed after the check/i);
      expect(subjectLines().audience).toBe('platform');
    });

    // Its annotations say the same call leaves the same state (SWITCHING).
    it('answers changed: false, without an error, once the audience is the one asked', async () => {
      const client = await asAuthor();
      const args = { kind: 'expertise', id: SUBJECT_LINES, audience: 'all' };
      const { confirmation } = await call(client, AUDIENCE, args);
      await call(client, AUDIENCE, { ...args, confirmation });

      const again = await call(client, AUDIENCE, { ...args, confirmation });
      const checkedAgain = await call(client, AUDIENCE, args);

      expect(again).toMatchObject({ audience: 'all', changed: false });
      expect(again.error).toBeUndefined();
      expect(checkedAgain).toMatchObject({ changed: false });
      expect(checkedAgain.confirmation).toBeUndefined();
    });

    // On a copy, what is changed there stays there (ADR 0019).
    it('keeps on a copy the item it opens there, and says so', async () => {
      const source = require('../../../packages/server/ai-skill/services/skills-source-client.js');
      const onCopy = jest.spyOn(source, 'isConfigured').mockReturnValue(true);
      try {
        const client = await asAuthor();
        const args = { kind: 'expertise', id: SUBJECT_LINES, audience: 'all' };
        const { confirmation } = await call(client, AUDIENCE, args);

        const answer = await call(client, AUDIENCE, { ...args, confirmation });

        expect(answer).toMatchObject({ changed: true, keptOnCopy: true });
        expect(subjectLines()).toMatchObject({
          audience: 'all',
          keptOnCopy: true,
          _keptOnCopyBy: f.ALICE,
        });
      } finally {
        onCopy.mockRestore();
      }
    });

    it('refuses a key made up or given for another change', async () => {
      const client = await asAuthor();
      const { confirmation } = await call(client, AUDIENCE, {
        kind: 'expertise',
        id: SUBJECT_LINES,
        audience: 'all',
      });

      const madeUp = await call(client, AUDIENCE, {
        kind: 'expertise',
        id: SUBJECT_LINES,
        audience: 'all',
        confirmation: 'made-up',
      });
      const otherItem = await call(client, AUDIENCE, {
        kind: 'expertise',
        id: 'deliverability.spam-words',
        audience: 'all',
        confirmation,
      });
      const someoneElse = await call(
        await harness.connectAs(OLGA, {
          group: f.PLATFORM_GROUP,
          scopes: WRITE,
        }),
        AUDIENCE,
        { kind: 'expertise', id: SUBJECT_LINES, audience: 'all', confirmation }
      );

      expect(madeUp.error).toMatch(/confirmation/i);
      expect(otherItem.error).toMatch(/confirmation/i);
      expect(someoneElse.error).toMatch(/confirmation/i);
      expect(subjectLines().audience).toBe('platform');
    });

    // The call log keeps metadata only (ADR 0012); which way an audience was
    // asked to go is one, and whether the call checked it or applied it.
    it('records which way the audience went in the call log, a check apart', async () => {
      const client = await asAuthor();
      const args = { kind: 'expertise', id: SUBJECT_LINES, audience: 'all' };
      const { confirmation } = await call(client, AUDIENCE, args);
      await call(client, AUDIENCE, { ...args, confirmation });

      const audienceLogs = (await harness.callLogs()).filter(
        (log) => log.name === AUDIENCE
      );
      expect(audienceLogs).toEqual([
        expect.objectContaining({
          objectIds: [SUBJECT_LINES],
          change: 'audience:all:check',
          clientId: 'test-client',
        }),
        expect.objectContaining({
          objectIds: [SUBJECT_LINES],
          change: 'audience:all',
        }),
      ]);
    });

    it('records no change for another tool, nor an audience it does not know', async () => {
      const client = await asAuthor();
      await call(client, 'find_skills', { audience: 'all' });
      await call(client, AUDIENCE, {
        kind: 'expertise',
        id: SUBJECT_LINES,
        audience: 'everyone, and more',
      });

      const changes = (await harness.callLogs()).map((log) => log.change);
      expect(changes.every((change) => change == null)).toBe(true);
    });

    it('never opens what was never published', async () => {
      const answer = await call(await asAuthor(), AUDIENCE, {
        kind: 'expertise',
        id: DARK_MODE,
        audience: 'all',
      });

      expect(answer.error).toMatch(/never published/i);
      // Whoever publishes, a person or an assistant (publish_draft).
      expect(answer.error).not.toMatch(/a person publishes/i);
    });

    // Read by no company until a version of it is published again, as the
    // back office refuses it (SKILL_OPEN_ARCHIVED).
    it('never opens what is archived, and says to publish it again', async () => {
      harness.seed({
        ...SEED,
        expertises: SEED.expertises.map((e) =>
          e.expertiseId === SUBJECT_LINES ? { ...e, status: 'ARCHIVED' } : e
        ),
      });

      const answer = await call(await asAuthor(), AUDIENCE, {
        kind: 'expertise',
        id: SUBJECT_LINES,
        audience: 'all',
      });

      expect(answer.error).toMatch(/archived: publish a version of it again/i);
      expect(subjectLines()).toMatchObject({
        status: 'ARCHIVED',
        audience: 'platform',
      });
    });

    it('refuses a user who may not manage the platform, whatever the token says', async () => {
      const client = await harness.connectAs(f.ERIN, { scopes: WRITE });

      const answer = await call(client, AUDIENCE, {
        kind: 'expertise',
        id: SUBJECT_LINES,
        audience: 'all',
      });

      expect(answer.error).toMatch(/not allowed/i);
    });
  });

  // Turned on by #1435 (publishing a draft from an assistant, in two steps)
  describe('publishing a draft', () => {
    // A major needs its changelog and release notes, as in the back office.
    const DRAFT = {
      kind: 'expertise',
      id: SUBJECT_LINES,
      changelog: 'Shorter subjects',
      releaseNotes: 'Subjects get shorter.',
    };
    const check = (client, args = {}) =>
      call(client, PUBLISH, { ...DRAFT, ...args });
    const confirm = (client, confirmation, args = {}) =>
      call(client, PUBLISH, { ...DRAFT, confirmation, ...args });

    it('is a destructive tool listed only with the skills:write scope', async () => {
      const reader = await harness.connectAs(f.ALICE, {
        group: f.PLATFORM_GROUP,
      });
      const names = (await toolsOf(reader)).map((t) => t.name);
      expect(names).not.toContain(PUBLISH);
      expect(names).not.toContain(READ_CHECK);

      const tools = await toolsOf(await asAuthor());
      expect(tools.find((t) => t.name === PUBLISH).annotations).toMatchObject({
        readOnlyHint: false,
        destructiveHint: true,
        idempotentHint: false,
      });
      expect(
        tools.find((t) => t.name === READ_CHECK).annotations
      ).toMatchObject({ readOnlyHint: true, destructiveHint: false });
    });

    // What the model reads must not contradict the tool (ADR 0019).
    it('is named by the writing tools, which no longer keep publishing to a person', async () => {
      const client = await asAuthor();
      const writing = (await toolsOf(client)).filter((t) =>
        /^(propose|create)_/.test(t.name)
      );
      const written = await client.callTool({
        name: 'propose_expertise_change',
        arguments: {
          expertiseId: SUBJECT_LINES,
          body: '## [length] Length\n\nShorter.',
          changelog: 'Shorter',
        },
      });

      expect(writing).toHaveLength(4);
      [
        ...writing.map((t) => t.description),
        written.content.map((part) => part.text).join('\n'),
      ].forEach((text) => {
        expect(text).toMatch(/publish_draft/);
        expect(text).not.toMatch(
          /never published from here|a person publishes/i
        );
      });
    });

    it('publishes nothing at the first call, and answers the guard with a key', async () => {
      const answer = await check(await asAuthor());

      expect(answer).toMatchObject({
        id: SUBJECT_LINES,
        version: '3.0',
        published: false,
        status: 'done',
        guard: { usedBy: [], cases: [], missing: [] },
        confirmation: expect.any(String),
      });
      expect(subjectLines().activeVersion).toEqual({ major: 2, minor: 1 });
    });

    // The guard runs on the server (ADR 0019): no call waits for the AI.
    it('starts the guard on the server, and answers it once done to whoever reads it', async () => {
      const publication = require('../../../packages/server/ai-skill/services/skills-publication.service.js');
      const guardRuns = require('../../../packages/server/ai-skill/services/guard-runs.js');
      const USED_BY = [{ featureType: 'subject_generation' }];
      const plan = jest
        .spyOn(publication, 'planPublication')
        .mockResolvedValue({ usedBy: USED_BY, calls: 4, missing: [] });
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
        const client = await asAuthor();

        const started = await check(client);
        const { guardId } = started;
        const stillRunning = await call(client, READ_CHECK, { guardId });
        replayed();
        await guardRuns.guardRunsSettled();
        const done = await call(client, READ_CHECK, { guardId });
        const someoneElse = await call(
          await harness.connectAs(OLGA, {
            group: f.PLATFORM_GROUP,
            scopes: WRITE,
          }),
          READ_CHECK,
          { guardId }
        );

        expect(started).toMatchObject({
          status: 'running',
          guardId: expect.any(String),
          guard: { usedBy: USED_BY, calls: 4 },
          next: expect.stringMatching(/read_publication_check/),
        });
        expect(started.confirmation).toBeUndefined();
        expect(stillRunning.status).toBe('running');
        expect(done).toMatchObject({
          status: 'done',
          confirmation: expect.any(String),
        });
        expect(someoneElse.error).toMatch(/no check/i);
        expect((await confirm(client, done.confirmation)).published).toBe(true);
      } finally {
        plan.mockRestore();
        replay.mockRestore();
      }
    });

    it('publishes on the key of the draft checked', async () => {
      const client = await asAuthor();
      const { confirmation } = await check(client);

      const answer = await confirm(client, confirmation);

      expect(answer).toMatchObject({
        version: '3.0',
        published: true,
        keptOnCopy: false,
      });
      expect(subjectLines().activeVersion).toEqual({ major: 3, minor: 0 });
      expect(versionOf(subjectLines(), 2, 1).status).toBe('ARCHIVED');
      expect(versionOf(subjectLines(), 3, 0)).toMatchObject({
        changelog: DRAFT.changelog,
        releaseNotes: DRAFT.releaseNotes,
      });
    });

    it('refuses a major version without its changelog, as the back office does', async () => {
      const answer = await call(await asAuthor(), PUBLISH, {
        kind: 'expertise',
        id: SUBJECT_LINES,
      });

      expect(answer.error).toMatch(/release note/i);
      expect(harness.stored('guardRuns')).toEqual([]);
    });

    it('refuses other release notes than the ones checked', async () => {
      const client = await asAuthor();
      const { confirmation } = await check(client);

      const answer = await confirm(client, confirmation, {
        releaseNotes: 'Something else.',
      });

      expect(answer.error).toMatch(/differ/i);
      expect(subjectLines().activeVersion).toEqual({ major: 2, minor: 1 });
    });

    // On a copy, what is published there stays there (ADR 0019).
    it('keeps on a copy what it publishes there, and says so', async () => {
      const source = require('../../../packages/server/ai-skill/services/skills-source-client.js');
      const onCopy = jest.spyOn(source, 'isConfigured').mockReturnValue(true);
      try {
        const client = await asAuthor();
        const { confirmation } = await check(client);

        const answer = await confirm(client, confirmation);

        expect(answer).toMatchObject({ published: true, keptOnCopy: true });
        expect(subjectLines()).toMatchObject({ keptOnCopy: true });
      } finally {
        onCopy.mockRestore();
      }
    });

    // It does not choose, as the back office's batch does not (#1431).
    it('asks which draft to publish when there are several, and publishes the one given', async () => {
      harness.seed({
        ...SEED,
        expertises: SEED.expertises.map((e) =>
          e.expertiseId === SUBJECT_LINES
            ? {
                ...e,
                versions: [
                  ...e.versions,
                  {
                    ...versionOf(e, 3, 0),
                    _id: undefined,
                    versionMajor: 2,
                    versionMinor: 2,
                  },
                ],
              }
            : e
        ),
      });
      const client = await asAuthor();

      const several = await check(client);
      const { confirmation } = await check(client, { version: '2.2' });
      const answer = await confirm(client, confirmation, { version: '2.2' });

      expect(several.error).toMatch(/several drafts/i);
      expect(several.error).toMatch(/3\.0/);
      expect(several.error).toMatch(/2\.2/);
      expect(answer).toMatchObject({ version: '2.2', published: true });
      expect(subjectLines().activeVersion).toEqual({ major: 2, minor: 2 });
      expect(versionOf(subjectLines(), 3, 0).status).toBe('DRAFT');
    });

    it('refuses a key when the draft changed after the check', async () => {
      const client = await asAuthor();
      const { confirmation } = await check(client);
      await call(client, 'propose_expertise_change', {
        expertiseId: SUBJECT_LINES,
        body: '## [length] Length\n\nChanged after the check.',
        changelog: 'Changed',
      });

      const answer = await confirm(client, confirmation);

      expect(answer.error).toMatch(/changed/i);
      expect(subjectLines().activeVersion).toEqual({ major: 2, minor: 1 });
    });

    // Up to the write itself: a draft written between the check of the key
    // and the publication is refused by the versioning (ADR 0014).
    it('publishes on the condition that the draft checked is the one written', async () => {
      const publication = require('../../../packages/server/ai-skill/services/skills-publication.service.js');
      const publish = jest.spyOn(publication, 'publishVersion');
      const readAt = new Date('2026-11-04T10:00:00.000Z');
      harness.seed({
        ...SEED,
        expertises: SEED.expertises.map((e) =>
          e.expertiseId === SUBJECT_LINES
            ? {
                ...e,
                versions: e.versions.map((v) =>
                  v.status === 'DRAFT' ? { ...v, updatedAt: readAt } : v
                ),
              }
            : e
        ),
      });
      const client = await asAuthor();
      const { confirmation } = await check(client);

      await confirm(client, confirmation);

      expect(publish).toHaveBeenCalledWith(
        expect.objectContaining({
          payload: expect.objectContaining({ updatedAt: readAt }),
        }),
        expect.anything()
      );
      publish.mockRestore();
    });

    it('refuses a key made up, or given to another person', async () => {
      const { confirmation } = await check(await asAuthor());
      const other = await harness.connectAs(OLGA, {
        group: f.PLATFORM_GROUP,
        scopes: WRITE,
      });

      const madeUp = await confirm(await asAuthor(), 'made-up');
      const someoneElse = await confirm(other, confirmation);

      expect(madeUp.error).toMatch(/confirmation/i);
      expect(someoneElse.error).toMatch(/confirmation/i);
      expect(subjectLines().activeVersion).toEqual({ major: 2, minor: 1 });
    });

    it('refuses a key given more than an hour ago', async () => {
      const client = await asAuthor();
      const { confirmation } = await check(client);
      const later = Date.now() + 61 * 60 * 1000;
      const clock = jest.spyOn(Date, 'now').mockReturnValue(later);

      try {
        const answer = await confirm(client, confirmation);

        expect(answer.error).toMatch(/expired/i);
        expect(subjectLines().activeVersion).toEqual({ major: 2, minor: 1 });
      } finally {
        clock.mockRestore();
      }
    });

    it('says when there is no draft to publish', async () => {
      const answer = await call(await asAuthor(), PUBLISH, {
        kind: 'expertise',
        id: 'deliverability.spam-words',
      });

      expect(answer.error).toMatch(/no draft/i);
    });

    it('records the publication with the user, the application and the guard', async () => {
      const client = await asAuthor();
      const { confirmation } = await check(client);
      await confirm(client, confirmation);

      expect(versionOf(subjectLines(), 3, 0).guardHistory).toEqual([
        expect.objectContaining({
          decision: 'published',
          by: f.ALICE,
          application: 'test-client',
        }),
      ]);
    });

    it('refuses a user who may not manage the platform, whatever the token says', async () => {
      const client = await harness.connectAs(f.ERIN, { scopes: WRITE });

      const answer = await check(client);

      expect(answer.error).toMatch(/not allowed/i);
    });
  });
});
