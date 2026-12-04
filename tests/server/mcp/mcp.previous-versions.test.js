/**
 * @jest-environment ./tests/helpers/node-globals-environment.js
 */
'use strict';

// Reading a previous version of a skill or an expertise, and comparing two
// (ADR 0031, epic #1662). A client company reads the versions published since
// the item was opened to it, the first one dated by the opening; the platform
// company reads every published version. Anything else is answered as not
// found, in the same words, so nothing tells a client that a version exists.

const harness = require('../../helpers/mcp-harness');
const f = require('../../helpers/mcp-fixtures');
const h = require('../../helpers/mcp-version-history-seed');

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
const asClient = () => harness.connectAs(f.FRANK);
const asPlatform = () =>
  harness.connectAs(f.ALICE, { group: f.PLATFORM_GROUP });
const versionUri = (kind, id, version) =>
  `lepatron://${kind}/${id}/versions/${version}`;

describe('previous versions', () => {
  beforeEach(() => harness.seed(h.SEED));
  afterEach(() => harness.disconnect());

  // Turned on by #1742 (an assistant reads a previous version)
  describe.skip('a previous version of an item', () => {
    it('is read by fetch, with its release note, number and date', async () => {
      const document = await call(await asClient(), 'fetch', {
        id: `expertise:${h.PROSPECT}`,
        version: '2.0',
      });

      expect(document.text).toContain('Under 50 characters.');
      expect(document.text).not.toContain('Under 45 characters.');
      expect(document.metadata).toMatchObject({
        version: '2.0',
        publishedAt: '2026-11-10T08:00:00.000Z',
        releaseNotes: 'Under 50 characters, one promise.',
      });
      expect(document.metadata).not.toHaveProperty('changelog');
    });

    it('is served by a resource per version, for an expertise and a skill', async () => {
      const client = await asClient();

      const expertise = await read(
        client,
        versionUri('expertises', h.PROSPECT, '2.0')
      );
      const skill = await read(
        client,
        versionUri('skills', h.PROSPECT_MAIL, '1.1')
      );

      expect(expertise).toContain('Under 50 characters.');
      expect(expertise).toContain(
        'Version 2.0, published on 2026-11-10 (UTC).'
      );
      expect(skill).toContain('2. Write three subjects.');
      expect(skill).toContain('Version 1.1, published on 2026-11-12 (UTC).');
    });

    it('dates the version a client first saw by the opening', async () => {
      const document = await call(await asClient(), 'fetch', {
        id: `expertise:${h.PROSPECT}`,
        version: '1.1',
      });

      expect(document.text).toContain('Never all caps.');
      expect(document.metadata.publishedAt).toBe(h.OPENED);
    });

    it('answers a client a version published before the opening, a draft or no version, in the same words', async () => {
      const client = await asClient();
      const fetchVersion = async (version) =>
        (
          await call(client, 'fetch', {
            id: `expertise:${h.PROSPECT}`,
            version,
          })
        ).error;

      const beforeOpening = await fetchVersion('1.0');
      expect(beforeOpening).toMatch(/not found/i);
      expect(await fetchVersion('3.0')).toBe(beforeOpening);
      expect(await fetchVersion('9.9')).toBe(beforeOpening);
      expect(
        await readError(client, versionUri('expertises', h.PROSPECT, '1.0'))
      ).toBe(
        await readError(client, versionUri('expertises', h.PROSPECT, '9.9'))
      );
    });

    it('lets the platform company read a version published before the opening, with its change log', async () => {
      const document = await call(await asPlatform(), 'fetch', {
        id: `expertise:${h.PROSPECT}`,
        version: '1.0',
      });

      expect(document.text).toContain('Under 70 characters.');
      expect(document.metadata).toMatchObject({
        version: '1.0',
        publishedAt: '2026-10-01T08:00:00.000Z',
        changelog: 'From the workshop',
      });
    });

    it('never serves a draft as a previous version, even to the platform company', async () => {
      const answer = await call(await asPlatform(), 'fetch', {
        id: `expertise:${h.PROSPECT}`,
        version: '3.0',
      });

      expect(answer.error).toMatch(/not found/i);
    });

    it('reads the active version when fetch is given none, as before', async () => {
      const document = await call(await asClient(), 'fetch', {
        id: `expertise:${h.PROSPECT}`,
      });

      expect(document.metadata.version).toBe('2.1');
    });
  });

  // Turned on by #1743 (compare_versions)
  describe.skip('compare_versions', () => {
    const compare = async (client, from, to) =>
      call(client, 'compare_versions', {
        kind: 'expertise',
        id: h.PROSPECT,
        from,
        to,
      });
    const sectionOf = (answer, title) =>
      answer.sections.find((section) => section.title === title);

    it('is a read-only tool, every parameter described', async () => {
      const { tools } = await (await asClient()).listTools();
      const tool = tools.find((t) => t.name === 'compare_versions');

      expect(tool.annotations).toMatchObject({
        readOnlyHint: true,
        destructiveHint: false,
      });
      Object.values(tool.inputSchema.properties).forEach((property) =>
        expect(property.description).toEqual(expect.any(String))
      );
    });

    it('cuts the difference by section: added, removed, changed, with the lines gained and lost', async () => {
      const answer = await compare(await asClient(), '1.1', '2.1');

      expect(answer).toMatchObject({
        kind: 'expertise',
        id: h.PROSPECT,
        from: { version: '1.1', publishedAt: h.OPENED },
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
      const answer = await compare(await asClient(), '1.1', '2.1');

      expect(answer.releaseNotes).toEqual([
        { version: '2.0', releaseNotes: 'Under 50 characters, one promise.' },
        {
          version: '2.1',
          releaseNotes: 'Under 45 characters; one emoji at most.',
        },
      ]);
    });

    it('answers no difference between a version and itself', async () => {
      const answer = await compare(await asClient(), '2.1', '2.1');

      expect(answer.sections).toEqual([]);
      expect(answer.releaseNotes).toEqual([]);
    });

    it('answers a client a version it may not read as not found, as fetch does', async () => {
      const client = await asClient();

      const answer = await compare(client, '1.0', '2.1');
      const { error } = await call(client, 'fetch', {
        id: `expertise:${h.PROSPECT}`,
        version: '1.0',
      });

      expect(answer.error).toBe(error);
      expect(JSON.stringify(answer)).not.toContain('Under 70 characters.');
    });

    it('lets the platform company compare from a version before the opening', async () => {
      const answer = await compare(await asPlatform(), '1.0', '1.1');

      expect(sectionOf(answer, 'Length')).toMatchObject({
        gained: ['Under 60 characters.'],
        lost: ['Under 70 characters.'],
      });
    });
  });
});
