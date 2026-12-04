/**
 * @jest-environment ./tests/helpers/node-globals-environment.js
 */
'use strict';

// The pitch of a skill or an expertise (ADR 0031, epic #1662): one sentence
// of at most 280 characters saying what the item is for, written for a
// person. Required to open the item to every company, not to publish a new
// version of an item already open. `find_skills` and `list_changes` give it,
// null until it is written. It is not the description, which tells an
// assistant when to use the item.

const harness = require('../../helpers/mcp-harness');
const f = require('../../helpers/mcp-fixtures');
const s = require('../../helpers/mcp-catalog-changes-seed');

const WRITE = ['mcp:read', 'skills:write'];
const SUBJECT_LINES = 'redaction.subject-line'; // 2.1 active, 3.0 draft
const SUBJECT_IDEAS = 'redaction.subject-ideas';
const PITCH = 'Write subject lines that are read on a phone.';

const seedWith = (expertiseFields, skillFields = {}) =>
  harness.seed({
    ...f.SEED,
    expertises: f.EXPERTISES.map((e) =>
      e.expertiseId === SUBJECT_LINES ? { ...e, ...expertiseFields } : e
    ),
    skills: f.SKILLS.map((sk) =>
      sk.skillId === SUBJECT_IDEAS ? { ...sk, ...skillFields } : sk
    ),
  });
const subjectLines = () =>
  harness.stored('expertises').find((e) => e.expertiseId === SUBJECT_LINES);

const call = async (client, name, args) =>
  harness.answerOf(await client.callTool({ name, arguments: args }));
const asAuthor = () =>
  harness.connectAs(f.ALICE, { group: f.PLATFORM_GROUP, scopes: WRITE });
const OPEN = { kind: 'expertise', id: SUBJECT_LINES, audience: 'all' };
const PUBLISH = {
  kind: 'expertise',
  id: SUBJECT_LINES,
  changelog: 'Shorter subjects',
  releaseNotes: 'Subjects get shorter.',
};
// The check, then the change on its key, as an assistant makes it.
const checkThenConfirm = async (client, name, args) => {
  const check = await call(client, name, args);
  if (check.error) return check;
  return call(client, name, { ...args, confirmation: check.confirmation });
};

// Turned on by #1745 (an item carries a pitch)
describe.skip('the pitch of an item', () => {
  afterEach(() => harness.disconnect());

  describe('opening an item to every company', () => {
    it('is refused at the check without a pitch, saying why, and opens nothing', async () => {
      seedWith({ audience: 'platform' });

      const answer = await call(await asAuthor(), 'set_audience', OPEN);

      expect(answer.error).toMatch(/pitch/i);
      expect(subjectLines().audience).toBe('platform');
    });

    it('goes through once the item has a pitch', async () => {
      seedWith({ audience: 'platform', pitch: PITCH });

      const answer = await checkThenConfirm(
        await asAuthor(),
        'set_audience',
        OPEN
      );

      expect(answer.error).toBeUndefined();
      expect(subjectLines().audience).toBe('all');
    });
  });

  describe('publishing a version', () => {
    it('writes the pitch given with the publication', async () => {
      seedWith({ audience: 'platform' });

      const answer = await checkThenConfirm(await asAuthor(), 'publish_draft', {
        ...PUBLISH,
        pitch: PITCH,
      });

      expect(answer.published).toBe(true);
      expect(subjectLines().pitch).toBe(PITCH);
    });

    it('refuses a pitch over 280 characters, and publishes nothing', async () => {
      seedWith({ audience: 'platform' });

      const answer = await call(await asAuthor(), 'publish_draft', {
        ...PUBLISH,
        pitch: 'x'.repeat(281),
      });

      expect(answer.error).toMatch(/280/);
      expect(subjectLines().activeVersion).toEqual({ major: 2, minor: 1 });
    });

    it('does not refuse a new version of an item already open that has no pitch', async () => {
      seedWith({ audience: 'all' });

      const answer = await checkThenConfirm(
        await asAuthor(),
        'publish_draft',
        PUBLISH
      );

      expect(answer.published).toBe(true);
      expect(subjectLines().activeVersion).toEqual({ major: 3, minor: 0 });
    });
  });

  describe('as an assistant reads it', () => {
    it('is given by find_skills, or null until written', async () => {
      seedWith({}, { pitch: PITCH });
      const withPitch = await call(
        await harness.connectAs(f.FRANK),
        'find_skills',
        {}
      );
      seedWith({});
      const without = await call(
        await harness.connectAs(f.FRANK),
        'find_skills',
        {}
      );

      expect(withPitch.skills[0]).toMatchObject({
        skillId: SUBJECT_IDEAS,
        pitch: PITCH,
      });
      expect(without.skills[0].pitch).toBeNull();
    });

    it('is given by list_changes, or null until written', async () => {
      harness.seed({
        ...s.SEED,
        expertises: s.EXPERTISES.map((e) =>
          e.expertiseId === 'crm.governance' ? { ...e, pitch: PITCH } : e
        ),
      });

      const { changes } = await call(
        await harness.connectAs(f.FRANK),
        'list_changes',
        { since: '2026-11-16', until: '2026-11-22' }
      );

      expect(changes.find((c) => c.id === 'crm.governance').pitch).toBe(PITCH);
      expect(changes.find((c) => c.id === 'b2b.prospection').pitch).toBeNull();
    });
  });

  // The model reads the tools: they say what each text is for.
  describe('as the tools describe it', () => {
    it('tells the pitch, for a person, from the description, for an assistant', async () => {
      const { tools } = await (await asAuthor()).listTools();
      const publish = tools.find((t) => t.name === 'publish_draft');
      const findSkills = tools.find((t) => t.name === 'find_skills');

      const pitchParameter = publish.inputSchema.properties.pitch.description;
      expect(pitchParameter).toMatch(/what .* is for/i);
      expect(pitchParameter).toMatch(/not the description/i);
      expect(findSkills.description).toMatch(/pitch/i);
      expect(findSkills.description).toMatch(/description/i);
    });
  });
});
