/**
 * @jest-environment ./tests/helpers/node-globals-environment.js
 */
'use strict';

// The sources of a version (ADR 0031, epic #1662): each a link with its
// title, author, date and whether it is a reference, read by every company
// that reads the version. The authoring tools take them; the Markdown body
// stays as it is. No source is taken back from the text.

const harness = require('../../helpers/mcp-harness');
const f = require('../../helpers/mcp-fixtures');
const h = require('../../helpers/mcp-version-history-seed');

const WRITE = ['mcp:read', 'skills:write'];
const SUBJECT_LINES = 'redaction.subject-line'; // 2.1 active, 3.0 draft

const MOBILE_STUDY = {
  url: 'https://example.test/mobile-subject-lines',
  title: 'Subject lines on mobile',
  author: 'An email research lab',
  date: '2026-06-01',
  isReference: true,
};
const PREVIEW_TOOL = {
  url: 'https://example.test/preview-tool',
  title: 'A preview tool',
  isReference: false,
};

// The history seed, its active and previous versions given sources.
const withSources = (sourcesByVersion) => ({
  ...h.SEED,
  expertises: h.SEED.expertises.map((e) =>
    e.expertiseId === h.PROSPECT
      ? {
          ...e,
          versions: e.versions.map((v) => {
            const label = `${v.versionMajor}.${v.versionMinor}`;
            return sourcesByVersion[label]
              ? { ...v, sources: sourcesByVersion[label] }
              : v;
          }),
        }
      : e
  ),
});
// The subject lines expertise without its draft, its active version sourced.
const SUBJECT_LINES_SOURCED = {
  ...f.SEED,
  expertises: f.EXPERTISES.map((e) =>
    e.expertiseId === SUBJECT_LINES
      ? {
          ...e,
          versions: e.versions
            .filter((v) => v.status !== 'DRAFT')
            .map((v) =>
              v.status === 'ACTIVE' ? { ...v, sources: [MOBILE_STUDY] } : v
            ),
        }
      : e
  ),
};

const call = async (client, name, args) =>
  harness.answerOf(await client.callTool({ name, arguments: args }));
const read = async (client, uri) =>
  (await client.readResource({ uri })).contents[0].text;
const asConsultant = () =>
  harness.connectAs(f.ALICE, { group: f.PLATFORM_GROUP });
const asAuthor = () =>
  harness.connectAs(f.ALICE, { group: f.PLATFORM_GROUP, scopes: WRITE });
const draftOf = (id) =>
  harness
    .stored('expertises')
    .find((e) => e.expertiseId === id)
    .versions.find((v) => v.status === 'DRAFT');

// Turned on by #1744 (a version carries its sources)
describe('the sources of a version', () => {
  afterEach(() => harness.disconnect());

  describe('as an assistant reads them', () => {
    beforeEach(() =>
      harness.seed(withSources({ '2.0': [PREVIEW_TOOL], 2.1: [MOBILE_STUDY] }))
    );

    it('are given by fetch, to a client company', async () => {
      const document = await call(await harness.connectAs(f.FRANK), 'fetch', {
        id: `expertise:${h.PROSPECT}`,
      });

      expect(document.metadata.sources).toEqual([MOBILE_STUDY]);
    });

    it('are given by the resource of the version, the body left as it is', async () => {
      const text = await read(
        await harness.connectAs(f.FRANK),
        `lepatron://expertises/${h.PROSPECT}`
      );

      expect(text).toContain(h.BODY_2_1);
      expect(text).toContain(MOBILE_STUDY.url);
      expect(text).toContain(MOBILE_STUDY.title);
    });

    // A previous version is read by whoever manages the platform only.
    it('are those of the version read, for a previous version too', async () => {
      const document = await call(await asConsultant(), 'fetch', {
        id: `expertise:${h.PROSPECT}`,
        version: '2.0',
      });

      expect(document.metadata.sources).toEqual([PREVIEW_TOOL]);
    });

    it('are each one line of the resource, its title and link read as such', async () => {
      harness.seed(
        withSources({
          2.1: [
            {
              url: 'https://example.test/a_(b)',
              title: 'A [study]\nin two lines',
              author: 'A lab\nsomewhere',
              isReference: false,
            },
          ],
        })
      );

      const text = await read(
        await harness.connectAs(f.FRANK),
        `lepatron://expertises/${h.PROSPECT}`
      );

      expect(text).toContain(
        '- [A \\[study\\] in two lines](https://example.test/a_%28b%29), A lab somewhere'
      );
    });

    it('are an empty list for a version that has none', async () => {
      harness.seed(h.SEED);

      const document = await call(await harness.connectAs(f.FRANK), 'fetch', {
        id: `expertise:${h.PROSPECT}`,
      });

      expect(document.metadata.sources).toEqual([]);
    });
  });

  describe('as an assistant writes them', () => {
    it('are taken by propose_expertise_change and kept on the draft', async () => {
      harness.seed(SUBJECT_LINES_SOURCED);

      const answer = await call(await asAuthor(), 'propose_expertise_change', {
        expertiseId: SUBJECT_LINES,
        body: '## [length] Length\n\nKeep the subject under 45 characters.',
        changelog: 'Mobile previews',
        sources: [MOBILE_STUDY, PREVIEW_TOOL],
      });

      expect(answer.status).toBe('draft');
      expect(draftOf(SUBJECT_LINES).sources).toEqual([
        MOBILE_STUDY,
        PREVIEW_TOOL,
      ]);
    });

    it('start a new draft from those of the active version when none are given', async () => {
      harness.seed(SUBJECT_LINES_SOURCED);

      await call(await asAuthor(), 'propose_expertise_change', {
        expertiseId: SUBJECT_LINES,
        body: '## [length] Length\n\nKeep the subject under 45 characters.',
        changelog: 'Mobile previews',
      });

      expect(draftOf(SUBJECT_LINES).sources).toEqual([MOBILE_STUDY]);
    });

    it('are taken by propose_skill_change', async () => {
      harness.seed(h.SEED);

      const answer = await call(await asAuthor(), 'propose_skill_change', {
        skillId: h.PROSPECT_MAIL,
        procedure:
          '## [steps] Steps\n\n1. Read the brief.\n2. Write five subjects.',
        changelog: 'Five subjects',
        sources: [PREVIEW_TOOL],
      });

      expect(answer.status).toBe('draft');
    });

    it.each([
      ['without a link', { title: 'No link', isReference: true }],
      ['whose link is no web address', { url: 'not a link', title: 'Bad' }],
      ['whose link is a mail address', { url: 'mailto:someone@example.test' }],
      [
        'whose title holds a line break',
        { url: PREVIEW_TOOL.url, title: 'Two\nlines' },
      ],
    ])('refuses a source %s, and writes nothing', async (_case, source) => {
      harness.seed(SUBJECT_LINES_SOURCED);

      const answer = await call(await asAuthor(), 'propose_expertise_change', {
        expertiseId: SUBJECT_LINES,
        body: '## [length] Length\n\nShorter.',
        changelog: 'Shorter',
        sources: [source],
      });

      expect(answer.error).toEqual(expect.any(String));
      expect(harness.stored('expertises')).toEqual(
        SUBJECT_LINES_SOURCED.expertises
      );
    });
  });
});
