/**
 * @jest-environment ./tests/helpers/node-globals-environment.js
 */
'use strict';

// Reading a previous version of a skill or an expertise, and comparing two
// (ADR 0031, epic #1662), are for whoever manages the platform, who has the
// skills and expertises in charge: through any connection, a client
// company's included. Any other user reads the active version alone: a
// previous version is answered as not found, in the same words as one that
// does not exist, and compare_versions is not offered.

const harness = require('../../helpers/mcp-harness');
const f = require('../../helpers/mcp-fixtures');
const h = require('../../helpers/mcp-version-history-seed');
const {
  MaxSkillIdLength,
} = require('../../../packages/server/ai-skill/constant/skill-constants');
const {
  sectionDifference,
} = require('../../../packages/server/mcp/mcp-compare-versions.js');

const call = async (client, name, args) =>
  harness.answerOf(await client.callTool({ name, arguments: args }));
const read = async (client, uri) =>
  (await client.readResource({ uri })).contents[0].text;
const readError = async (client, uri) => {
  try {
    await client.readResource({ uri });
  } catch (err) {
    return err.message;
  }
  throw new Error(`${uri} was read`);
};
const toolNames = async (client) =>
  (await client.listTools()).tools.map((t) => t.name);
// A super admin of the platform company, connected to it or to a client.
const asConsultant = () =>
  harness.connectAs(f.ALICE, { group: f.PLATFORM_GROUP });
const asConsultantOfClient = () =>
  harness.connectAs(f.ALICE, { group: f.CLIENT_GROUP });
const versionUri = (kind, id, version) =>
  `lepatron://${kind}/${id}/versions/${version}`;
const fetchVersion = (client, version, id = h.PROSPECT) =>
  call(client, 'fetch', { id: `expertise:${id}`, version });

describe('previous versions', () => {
  beforeEach(() => harness.seed(h.SEED));
  afterEach(() => harness.disconnect());

  // Turned on by #1742 (an assistant reads a previous version)
  describe('a previous version of an item', () => {
    it('is read by fetch, with its release note, change log, number and date', async () => {
      const document = await fetchVersion(await asConsultant(), '2.0');

      expect(document.text).toContain('Under 50 characters.');
      expect(document.text).not.toContain('Under 45 characters.');
      expect(document.metadata).toMatchObject({
        version: '2.0',
        publishedAt: '2026-11-10T08:00:00.000Z',
        releaseNotes: 'Under 50 characters, one promise.',
        changelog: 'A retex on the tone',
      });
    });

    it('is served by a resource per version, for an expertise and a skill', async () => {
      const client = await asConsultant();

      const expertise = await read(
        client,
        versionUri('expertises', h.PROSPECT, '2.0')
      );
      const skill = await read(
        client,
        versionUri('skills', h.PROSPECT_MAIL, '1.0')
      );

      expect(expertise).toContain('Under 50 characters.');
      expect(expertise).toContain(
        'Version 2.0, published on 2026-11-10 (UTC).'
      );
      expect(skill).toContain('1. Read the brief.');
      expect(skill).not.toContain('2. Write three subjects.');
      expect(skill).toContain('Version 1.0, published on 2026-10-05 (UTC).');
    });

    // A retex is reported on the version the user runs.
    it('asks for no retex in a previous version of a skill, as the active one does', async () => {
      const client = await asConsultant();
      const skillVersion = (version) =>
        versionUri('skills', h.PROSPECT_MAIL, version);
      const fetched = (version) =>
        call(client, 'fetch', { id: `skill:${h.PROSPECT_MAIL}`, version });

      expect(await read(client, skillVersion('1.0'))).not.toContain(
        'report_retex'
      );
      expect((await fetched('1.0')).text).not.toContain('report_retex');
      expect(await read(client, skillVersion('1.1'))).toContain('report_retex');
      expect((await fetched('1.1')).text).toContain('report_retex');
    });

    it('is read even when it was published before the item was opened', async () => {
      const document = await fetchVersion(await asConsultant(), '1.0');

      expect(document.text).toContain('Under 70 characters.');
      expect(document.metadata.publishedAt).toBe('2026-10-01T08:00:00.000Z');
    });

    it('is read by a super admin connected to a client company', async () => {
      const document = await fetchVersion(await asConsultantOfClient(), '2.0');

      expect(document.text).toContain('Under 50 characters.');
    });

    it.each([
      ['a regular user', f.FRANK],
      ['a company admin', f.ERIN],
      ['a company tech admin', f.TESS],
      ['a writer', f.WREN],
      ['a reviewer', f.REX],
    ])(
      'is answered to %s of a client as not found, as a version that does not exist',
      async (_case, userId) => {
        const client = await harness.connectAs(userId);

        const published = (await fetchVersion(client, '2.0')).error;
        expect(published).toMatch(/not found/i);
        expect((await fetchVersion(client, '1.0')).error).toBe(published);
        expect((await fetchVersion(client, '9.9')).error).toBe(published);
        // A resource names its address: the address alone tells them apart.
        for (const version of ['2.0', '9.9']) {
          const uri = versionUri('expertises', h.PROSPECT, version);
          expect(await readError(client, uri)).toBe(
            `Resource not found: ${uri}`
          );
        }
        expect(JSON.stringify(await fetchVersion(client, '2.0'))).not.toContain(
          'Under 50 characters.'
        );
      }
    );

    it('serves a client the active version when asked for it by its number', async () => {
      const document = await fetchVersion(
        await harness.connectAs(f.FRANK),
        '2.1'
      );

      expect(document.text).toContain('Under 45 characters.');
      expect(document.metadata.version).toBe('2.1');
      // The change log is the platform company's: it may name a client.
      expect(document.metadata).not.toHaveProperty('changelog');
      expect(JSON.stringify(document)).not.toContain(
        'Mobile previews cut at 45'
      );
    });

    it('never serves a draft as a previous version', async () => {
      const answer = await fetchVersion(await asConsultant(), '3.0');

      expect(answer.error).toMatch(/not found/i);
    });

    it('reads the active version when fetch is given none, as before', async () => {
      const document = await call(await harness.connectAs(f.FRANK), 'fetch', {
        id: `expertise:${h.PROSPECT}`,
      });

      expect(document.metadata.version).toBe('2.1');
    });
  });

  // Turned on by #1743 (compare_versions)
  describe('compare_versions', () => {
    const compare = async (client, from, to) =>
      call(client, 'compare_versions', {
        kind: 'expertise',
        id: h.PROSPECT,
        from,
        to,
      });
    const sectionOf = (answer, title) =>
      answer.sections.find((section) => section.title === title);

    it('is offered to whoever manages the platform, a read-only tool, every parameter described', async () => {
      const { tools } = await (await asConsultant()).listTools();
      const tool = tools.find((t) => t.name === 'compare_versions');

      expect(tool.annotations).toMatchObject({
        readOnlyHint: true,
        destructiveHint: false,
      });
      Object.values(tool.inputSchema.properties).forEach((property) =>
        expect(property.description).toEqual(expect.any(String))
      );
    });

    it.each([
      ['a regular user', f.FRANK],
      ['a company admin', f.ERIN],
      ['a company tech admin', f.TESS],
      ['a writer', f.WREN],
      ['a reviewer', f.REX],
    ])('is not offered to %s of a client', async (_case, userId) => {
      expect(await toolNames(await harness.connectAs(userId))).not.toContain(
        'compare_versions'
      );
    });

    it('cuts the difference by section: added, removed, changed, with the lines gained and lost', async () => {
      const answer = await compare(await asConsultant(), '1.1', '2.1');

      expect(answer).toMatchObject({
        kind: 'expertise',
        id: h.PROSPECT,
        from: { version: '1.1', publishedAt: '2026-10-20T08:00:00.000Z' },
        to: { version: '2.1', publishedAt: '2026-11-20T08:00:00.000Z' },
      });
      expect(sectionOf(answer, 'Length')).toEqual({
        title: 'Length',
        change: 'changed',
        gained: ['Under 45 characters.'],
        lost: ['Under 60 characters.'],
      });
      expect(sectionOf(answer, 'Capitals')).toEqual({
        title: 'Capitals',
        change: 'removed',
        gained: [],
        lost: ['Never all caps.'],
      });
      expect(sectionOf(answer, 'Tone')).toMatchObject({
        change: 'added',
        gained: ['One promise.'],
      });
      expect(sectionOf(answer, 'Emoji')).toMatchObject({ change: 'added' });
    });

    it('gives the release note of every version after the first up to the second, in order', async () => {
      const answer = await compare(await asConsultant(), '1.1', '2.1');

      expect(answer.releaseNotes).toEqual([
        { version: '2.0', releaseNotes: 'Under 50 characters, one promise.' },
        {
          version: '2.1',
          releaseNotes: 'Under 45 characters; one emoji at most.',
        },
      ]);
    });

    it.each([
      ['a version and itself', '2.1', '2.1'],
      ['a version and an earlier one', '2.1', '1.1'],
      ['by their numbers, not their text', '1.10', '1.9'],
    ])(
      'refuses to compare %s, saying which comes first',
      async (_case, from, to) => {
        const answer = await compare(await asConsultant(), from, to);

        expect(answer.error).toMatch(/from must be an earlier version than to/);
      }
    );

    it('says it compares by section and by lines', async () => {
      const { tools } = await (await asConsultant()).listTools();
      const tool = tools.find((t) => t.name === 'compare_versions');

      expect(tool.description).toMatch(/per section and by lines/);
      expect(tool.inputSchema.properties.id.maxLength).toBe(MaxSkillIdLength);
    });

    it('leaves out the title a text gained, which repeats the item’s', () => {
      expect(
        sectionDifference(
          '## [length] Length\n\nShort.',
          '\n# Subject lines\n\n## [length] Length\n\nShort.',
          'Subject lines'
        )
      ).toEqual([]);
    });

    // Only the item's own title opening the text repeats it.
    it('tells a # line changed in the middle of a text', () => {
      expect(
        sectionDifference(
          '# Subject lines\n\nShort.\n\n# Contraintes\n\nNo emoji.',
          '# Subject lines\n\nShort.\n\n# Règles\n\nNo emoji.',
          'Subject lines'
        )
      ).toEqual([
        {
          title: '',
          change: 'changed',
          gained: ['# Règles'],
          lost: ['# Contraintes'],
        },
      ]);
    });

    it('tells a title that is not the item’s', () => {
      expect(
        sectionDifference(
          'Short.',
          '# Another title\n\nShort.',
          'Subject lines'
        )
      ).toEqual([
        {
          title: '',
          change: 'changed',
          gained: ['# Another title'],
          lost: [],
        },
      ]);
    });

    it('compares through a connection to a client company too', async () => {
      const answer = await compare(await asConsultantOfClient(), '2.0', '2.1');

      expect(sectionOf(answer, 'Length')).toMatchObject({
        gained: ['Under 45 characters.'],
        lost: ['Under 50 characters.'],
      });
    });

    it('answers a draft or a version that does not exist as not found', async () => {
      const client = await asConsultant();

      expect((await compare(client, '2.1', '3.0')).error).toMatch(/not found/i);
      expect((await compare(client, '0.9', '2.1')).error).toMatch(/not found/i);
    });

    // What an assistant met in a functional check: a refusal that said
    // neither what was missing nor what exists.
    it('names the version that is missing, and the published versions there are', async () => {
      const answer = await compare(await asConsultant(), '2.1', '3.0');

      expect(answer.error).toMatch(/3\.0/);
      expect(answer.error).toMatch(
        /published versions: 1\.0, 1\.1, 2\.0, 2\.1/
      );
      expect(answer.error).toMatch(/Code: NOT_FOUND\.$/);
    });

    it('says when the item itself is not found', async () => {
      const answer = await call(await asConsultant(), 'compare_versions', {
        kind: 'expertise',
        id: 'redaction.nothing',
        from: '1.0',
        to: '1.1',
      });

      expect(answer.error).toMatch(/no expertise redaction\.nothing/);
      expect(answer.error).not.toMatch(/published versions/);
    });
  });
});
