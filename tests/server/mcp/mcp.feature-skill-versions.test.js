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

describe('previous versions and drafts of a feature skill', () => {
  beforeEach(() => harness.seed(SEED));
  afterEach(() => harness.disconnect());

  // Turned on by #1809 (previous versions, the draft, precise refusals)
  describe.skip('a super admin fetches a previous version and the draft, and a refusal says what is missing', () => {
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
});
