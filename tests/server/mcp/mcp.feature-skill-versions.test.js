/**
 * @jest-environment ./tests/helpers/node-globals-environment.js
 */
'use strict';

// A super admin fetches a previous version of a feature skill, and the draft
// of any skill or expertise, by `version: "draft"` (ADR 0037, epic #1805). A
// refusal tells them what is missing; anyone else keeps the opaque answer
// (mcp.feature-skill-reading.test.js).

const harness = require('../../helpers/mcp-harness');
const f = require('../../helpers/mcp-fixtures');
const h = require('../../helpers/mcp-version-history-seed');
const k = require('../../helpers/mcp-feature-skill-seed');

const SEED = {
  ...k.SEED,
  expertises: [...k.SEED.expertises, h.PROSPECT_EXPERTISE],
};

const call = async (client, name, args) =>
  harness.answerOf(await client.callTool({ name, arguments: args }));
const fetchSkill = (client, id, version) =>
  call(client, 'fetch', { id: `skill:${id}`, ...(version && { version }) });
// A super admin of the platform company, with a token that cannot write
// skills (the harness's default scope), connected to it or to a client.
const asConsultant = () =>
  harness.connectAs(f.ALICE, { group: f.PLATFORM_GROUP });
const asConsultantOfClient = () =>
  harness.connectAs(f.ALICE, { group: f.CLIENT_GROUP });

const compare = (client, id, from, to) =>
  call(client, 'compare_versions', { kind: 'skill', id, from, to });
const GRANT = 'grant-of-the-refusals';

// A super admin of the platform company in the drafts mode.
async function inDraftsMode() {
  harness.seed({
    ...SEED,
    connections: [
      {
        _id: '507f1f77bcf86cd799439f14',
        grantId: GRANT,
        clientId: 'test-client',
        _user: f.ALICE,
        _company: f.PLATFORM_GROUP,
        connectedAt: new Date(),
        draftsUntil: null,
        expiresAt: f.daysFrom(1),
      },
    ],
  });
  const client = await harness.connectAs(f.ALICE, {
    group: f.PLATFORM_GROUP,
    scopes: ['mcp:read', 'skills:write'],
    grantId: GRANT,
  });
  await call(client, 'use_drafts', { on: true });
  return client;
}

describe('previous versions and drafts of a feature skill', () => {
  beforeEach(() => harness.seed(SEED));
  afterEach(() => harness.disconnect());

  describe('a super admin fetches a previous version and the draft, and a refusal says what is missing', () => {
    it('reads a previous version of a feature skill with its contract', async () => {
      const answer = await fetchSkill(
        await asConsultant(),
        k.SUBJECT_LINES,
        '1.0'
      );

      expect(answer.text).toContain('Under 60 characters.');
      expect(answer.text).toContain('Brief: {{prompt}}');
      expect(answer.text).not.toContain('Context: {{context}}');
      expect(answer.metadata.version).toBe('1.0');
    });

    it('reads the draft with its number, and says its schema is not declared by this instance', async () => {
      const answer = await fetchSkill(
        await asConsultant(),
        k.SUBJECT_LINES,
        'draft'
      );

      expect(answer.text).toContain('One promise.');
      expect(answer.text).toContain('Tone: {{tone}}');
      expect(answer.text).toContain(k.UNDECLARED_SCHEMA);
      expect(answer.text).toMatch(
        /not declared by this instance’s code|not declared by this instance's code/
      );
      expect(answer.metadata.version).toBe('1.2');
    });

    it('reads the draft of an expertise the same way, never by its number', async () => {
      const client = await asConsultant();
      const draft = await call(client, 'fetch', {
        id: `expertise:${h.PROSPECT}`,
        version: 'draft',
      });
      const byNumber = await call(client, 'fetch', {
        id: `expertise:${h.PROSPECT}`,
        version: '3.0',
      });

      expect(draft.text).toContain('A draft.');
      expect(draft.metadata.version).toBe('3.0');
      expect(byNumber.error).toMatch(/not found/i);
    });

    it('keeps an item the connected company does not see not found, its draft included', async () => {
      const ofClient = await asConsultantOfClient();

      expect((await fetchSkill(ofClient, k.INTERNAL_CHECK)).error).toMatch(
        /not found/i
      );
      expect(
        (await fetchSkill(ofClient, k.INTERNAL_CHECK, 'draft')).error
      ).toMatch(/not found/i);
      expect(
        (await fetchSkill(await asConsultant(), k.INTERNAL_CHECK, 'draft')).text
      ).toContain('A draft of the platform company.');
    });

    it('tells a super admin the version missing, with the published versions and the draft', async () => {
      const answer = await fetchSkill(
        await asConsultant(),
        k.SUBJECT_LINES,
        '2.0'
      );

      expect(answer.error).toMatch(/2\.0/);
      expect(answer.error).toMatch(/published versions: 1\.0, 1\.1/);
      expect(answer.error).toMatch(/draft: 1\.2/);
      expect(answer.error).toMatch(/Code: NOT_FOUND\.$/);
    });

    it('tells a super admin the item missing, without versions', async () => {
      const answer = await fetchSkill(
        await asConsultant(),
        'redaction.nothing',
        '1.0'
      );

      expect(answer.error).toMatch(/no skill redaction\.nothing/);
      expect(answer.error).not.toMatch(/published versions/);
    });
  });

  describe('a refusal says what exists, published versions and the open draft', () => {
    it('says a skill has no open draft, read with version draft', async () => {
      const answer = await fetchSkill(
        await asConsultant(),
        k.SPELLING,
        'draft'
      );

      expect(answer.error).toMatch(
        /no open draft of the skill redaction\.spelling/
      );
      expect(answer.error).toMatch(
        /published versions: 1\.0; its open draft: none/
      );
    });

    it('says the drafts mode serves no feature skill not marked for assistants, never a version undefined', async () => {
      const answer = await fetchSkill(await inDraftsMode(), k.SUBJECT_LINES);

      expect(answer.error).toMatch(
        /drafts mode, which serves no feature skill not marked for assistants: read the skill redaction\.subject-lines with version/
      );
      expect(answer.error).not.toMatch(/undefined/);
      expect(answer.error).toMatch(/Code: NOT_FOUND\.$/);
    });

    it('says an item with only a draft was never published, rather than unknown', async () => {
      const answer = await fetchSkill(await asConsultant(), k.SKETCH);

      expect(answer.error).toMatch(/never published; its open draft: 1\.0/);
      expect(answer.error).not.toMatch(/this user may read/);
    });

    it('says compare_versions has no open draft to compare to', async () => {
      const answer = await compare(
        await asConsultant(),
        k.SPELLING,
        'active',
        'draft'
      );

      expect(answer.error).toMatch(
        /no open draft of the skill redaction\.spelling/
      );
      expect(answer.error).not.toMatch(/undefined|version draft of/);
    });

    it('says compare_versions which version is missing, with what exists', async () => {
      const answer = await compare(
        await asConsultant(),
        k.SUBJECT_LINES,
        '0.9',
        '1.1'
      );

      expect(answer.error).toMatch(/no version 0\.9 of the skill/);
      expect(answer.error).toMatch(
        /published versions: 1\.0, 1\.1; its open draft: 1\.2/
      );
    });

    it.each([
      ['a regular user', 'regular_user'],
      ['a company admin', 'company_admin'],
      ['a technical admin', 'company_admin_tech'],
      ['a writer', 'writer'],
      ['a reviewer', 'reviewer'],
    ])(
      'refuses compare_versions on a feature skill as not found, opaque, to %s',
      async (_case, role) => {
        const client = await asConsultant();
        harness.update('users', f.ALICE, { role });

        const answer = await compare(
          client,
          k.SUBJECT_LINES,
          'active',
          'draft'
        );

        expect(answer.error).toMatch(
          /^Not found: no such skill, expertise or version, or this user may not read it\./
        );
        expect(answer.error).toMatch(/Code: NOT_FOUND\.$/);
        expect(answer.error).not.toMatch(/published versions|draft:/);
      }
    );
  });
});
