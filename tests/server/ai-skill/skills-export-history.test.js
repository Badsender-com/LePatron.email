/**
 * @jest-environment ./tests/helpers/node-globals-environment.js
 */
'use strict';

// The skills export carries every published version (ADR 0031, epic #1662,
// amending ADR 0018): its number, content, release note, sources and pitch,
// the author as a name, never the retex. On import, the past versions the
// target lacks arrive archived and the active one as a draft, as before; a
// past version the target already holds is left as it is. One store stands
// for both instances, as in the export's own tests.

const { createMcpStore } = require('../../helpers/mcp-fake-models');

const store = createMcpStore();
jest.doMock(
  '../../../packages/server/common/models.common.js',
  () => store.models
);

// The features of the code that use an item (ADR 0019): none by default, so
// a new item arrives published; a test names one to see the guard keep it a
// draft (ADR 0039).
const mockManifests = [];
jest.doMock(
  '../../../packages/server/ai-skill/services/manifest-registry.js',
  () => ({
    ...jest.requireActual(
      '../../../packages/server/ai-skill/services/manifest-registry.js'
    ),
    listManifests: () => mockManifests,
  })
);
jest.doMock('../../../packages/server/utils/logger.js', () => ({
  log: jest.fn(),
  info: jest.fn(),
  warn: jest.fn(),
  error: jest.fn(),
  debug: jest.fn(),
}));

const f = require('../../helpers/mcp-fixtures');
const h = require('../../helpers/mcp-version-history-seed');
const FORMAT_1_FILE = require('../../helpers/fixtures/skills-export-format-1-prospect.json');

const ALICE = { id: f.ALICE, name: 'Alice', role: 'super_admin' };
const ORIGIN = 'https://source.lepatron.example';
const SOURCE = {
  url: 'https://example.test/mobile-subject-lines',
  title: 'Subject lines on mobile',
  isReference: true,
};
const PITCH = 'Write prospecting emails that get an answer.';

// The source instance: the history seed, its versions written by Alice, 2.0
// addressing a retex, 2.1 sourced, the item pitched.
const SOURCE_INSTANCE = {
  ...h.SEED,
  expertises: [
    {
      ...h.PROSPECT_EXPERTISE,
      pitch: PITCH,
      versions: h.PROSPECT_EXPERTISE.versions.map((v) => ({
        ...v,
        createdBy: f.ALICE,
        ...(v.versionMajor === 2 &&
          v.versionMinor === 0 && { retexIds: ['507f1f77bcf86cd799439e01'] }),
        ...(v.status === 'ACTIVE' && { sources: [SOURCE] }),
      })),
    },
  ],
  skills: [],
};
const EMPTY_TARGET = { ...f.SEED, expertises: [], skills: [] };

const prospect = () =>
  store.stored('expertises').find((e) => e.expertiseId === h.PROSPECT);
const labels = (doc) =>
  doc.versions.map((v) => `${v.versionMajor}.${v.versionMinor} ${v.status}`);
const versionOf = (doc, label) =>
  doc.versions.find((v) => `${v.versionMajor}.${v.versionMinor}` === label);
const clone = (value) => JSON.parse(JSON.stringify(value));

// Turned on by #1748 (the skills export carries every published version)
describe('the skills export carries the published versions', () => {
  let exportSkills;
  let readSkillsExport;
  let previewImport;
  let importSkills;
  let file;

  beforeAll(() => {
    ({
      exportSkills,
      readSkillsExport,
    } = require('../../../packages/server/ai-skill/services/skills-export.service'));
    ({
      previewImport,
      importSkills,
    } = require('../../../packages/server/ai-skill/services/skills-import.service'));
  });

  beforeEach(async () => {
    store.seed(SOURCE_INSTANCE);
    file = clone(
      await exportSkills(
        { expertiseIds: [h.PROSPECT] },
        { user: ALICE, origin: ORIGIN }
      )
    );
  });

  const importInto = async (target, chosen = file) => {
    store.seed(target);
    return importSkills(
      readSkillsExport(clone(chosen)),
      { expertiseIds: [h.PROSPECT] },
      { user: ALICE }
    );
  };

  it('carries every published version of the item, never its draft', async () => {
    const text = JSON.stringify(file);

    [h.BODY_1_0, h.BODY_1_1, h.BODY_2_0, h.BODY_2_1].forEach((body) =>
      expect(text).toContain(JSON.stringify(body).slice(1, -1))
    );
    expect(text).not.toContain('A draft.');
  });

  it('carries the sources and the pitch, the author as a name, never the retex', async () => {
    const text = JSON.stringify(file);

    expect(text).toContain(SOURCE.url);
    expect(text).toContain(PITCH);
    expect(text).toContain('"Alice"');
    expect(text).not.toContain(f.ALICE);
    expect(text).not.toContain('507f1f77bcf86cd799439e01');
  });

  it('changes its format number, which an older instance refuses', async () => {
    expect(file.format).toBeGreaterThan(FORMAT_1_FILE.format);
  });

  it('adds the past versions the target lacks as archived, and publishes the active one on a new item', async () => {
    await importInto(EMPTY_TARGET);

    expect(labels(prospect())).toEqual([
      '1.0 ARCHIVED',
      '1.1 ARCHIVED',
      '2.0 ARCHIVED',
      '2.1 ACTIVE',
    ]);
    expect(versionOf(prospect(), '1.1')).toMatchObject({
      body: h.BODY_1_1,
      releaseNotes: 'Shorter, no capitals.',
      authorName: 'Alice',
    });
    expect(versionOf(prospect(), '2.1').sources).toEqual([SOURCE]);
    expect(versionOf(prospect(), '2.1').authorName).toBe('Alice');
  });

  it('keeps the author of a version it received when it exports it again', async () => {
    await importInto(EMPTY_TARGET);
    // Published here by Erin, who wrote none of it.
    store.update('expertises', prospect()._id, {
      status: 'ACTIVE',
      activeVersion: { major: 2, minor: 1 },
      versions: prospect().versions.map((v) =>
        v.status === 'DRAFT'
          ? {
              ...v,
              status: 'ACTIVE',
              createdBy: f.ERIN,
              activatedAt: new Date(),
            }
          : v
      ),
    });

    const again = clone(
      await exportSkills(
        { expertiseIds: [h.PROSPECT] },
        { user: ALICE, origin: ORIGIN }
      )
    );

    const [item] = again.expertises;
    expect(item.version.authorName).toBe('Alice');
    expect(item.pastVersions.map((v) => v.authorName)).toEqual([
      'Alice',
      'Alice',
      'Alice',
    ]);
  });

  it('leaves a past version the target already holds as it is, and the preview says so', async () => {
    const held = {
      ...h.PROSPECT_EXPERTISE,
      audience: 'platform',
      audienceHistory: [],
      activeVersion: { major: 1, minor: 1 },
      versions: [
        { ...h.PROSPECT_EXPERTISE.versions[0], releaseNotes: 'Ours.' },
        { ...h.PROSPECT_EXPERTISE.versions[1], status: 'ACTIVE' },
      ],
    };
    store.seed({ ...EMPTY_TARGET, expertises: [held] });

    const preview = await previewImport(readSkillsExport(clone(file)));
    await importInto({ ...EMPTY_TARGET, expertises: [held] });

    expect(preview.items[0]).toMatchObject({
      id: h.PROSPECT,
      state: 'update',
      pastVersions: { added: ['2.0'], kept: ['1.0', '1.1'] },
    });
    expect(versionOf(prospect(), '1.0').releaseNotes).toBe('Ours.');
    expect(labels(prospect())).toEqual([
      '1.0 ARCHIVED',
      '1.1 ACTIVE',
      '2.0 ARCHIVED',
      '2.1 DRAFT',
    ]);
  });

  it('dates the versions it adds as received by the import, never as published here', async () => {
    const before = Date.now();
    await importInto(EMPTY_TARGET);

    const archived = prospect().versions.filter((v) => v.status === 'ARCHIVED');
    archived.forEach((v) => {
      expect(new Date(v.receivedAt).getTime()).toBeGreaterThanOrEqual(before);
      expect(v.activatedAt).toBeFalsy();
    });
  });

  it('carries the test cases of the active version only, and stores the past ones without', async () => {
    const BRIEF = { name: 'A brief', input: { brief: 'Sale' } };
    const tested = {
      ...h.PROSPECT_SKILL,
      versions: h.PROSPECT_SKILL.versions.map((v) => ({
        ...v,
        testCases: [BRIEF],
      })),
    };
    store.seed({ ...h.SEED, expertises: [], skills: [tested] });
    const exported = clone(
      await exportSkills(
        { skillIds: [h.PROSPECT_MAIL] },
        { user: ALICE, origin: ORIGIN }
      )
    );
    const [item] = exported.skills;

    expect(item.version.testCases).toEqual([BRIEF]);
    expect(item.pastVersions).toHaveLength(1);
    expect(item.pastVersions[0]).not.toHaveProperty('testCases');

    // A file written by hand that carries them anyway: they stay out.
    item.pastVersions[0].testCases = [BRIEF];
    store.seed(EMPTY_TARGET);
    await importSkills(
      readSkillsExport(exported),
      { skillIds: [h.PROSPECT_MAIL] },
      { user: ALICE }
    );
    const skill = store
      .stored('skills')
      .find((s) => s.skillId === h.PROSPECT_MAIL);
    expect(versionOf(skill, '1.0').testCases || []).toEqual([]);
    expect(versionOf(skill, '1.1').testCases).toEqual([BRIEF]);
  });

  it.each([
    ['repeated', (item) => item.pastVersions.push(item.pastVersions[0])],
    [
      'at the version of its item',
      (item) => item.pastVersions.push({ ...item.version }),
    ],
    [
      'past the version of its item',
      (item) => item.pastVersions.push({ ...item.version, major: 9 }),
    ],
  ])(
    'refuses the whole file when a previous version is %s',
    (_case, change) => {
      const broken = clone(file);
      change(broken.expertises[0]);

      expect(() => readSkillsExport(broken)).toThrow(
        expect.objectContaining({
          status: 400,
          field: 'expertises.0.pastVersions.3',
        })
      );
    }
  );

  it('words a previous version not before its item apart from a repeated one', () => {
    const repeated = clone(file);
    repeated.expertises[0].pastVersions.push(
      repeated.expertises[0].pastVersions[0]
    );
    const ahead = clone(file);
    ahead.expertises[0].pastVersions.push({ ...ahead.expertises[0].version });

    expect(() => readSkillsExport(repeated)).toThrow(
      'SKILLS_EXPORT_FIELD_DUPLICATE'
    );
    expect(() => readSkillsExport(ahead)).toThrow(
      'SKILLS_EXPORT_PAST_VERSION_NOT_BEFORE'
    );
  });

  // A real file of format 1, before the history: the active version only,
  // published on a new item as one of format 2 is (ADR 0039).
  it('still imports a file of the previous format, its active version alone', async () => {
    await importInto(EMPTY_TARGET, FORMAT_1_FILE);

    expect(labels(prospect())).toEqual(['2.1 ACTIVE']);
  });

  // A file is read by its own format (ADR 0018): format 1 knows no pitch,
  // previous version, source nor author, and leaves them out.
  it('reads a file of the previous format by its own fields only', () => {
    const older = clone(FORMAT_1_FILE);
    const [item] = older.expertises;
    item.pitch = PITCH;
    item.pastVersions = [{ ...item.version, major: 1, minor: 0 }];
    item.version.sources = [SOURCE];
    item.version.authorName = 'Alice';

    const [read] = readSkillsExport(older).expertises;

    expect(read).not.toHaveProperty('pitch');
    expect(read).not.toHaveProperty('pastVersions');
    expect(read.version).not.toHaveProperty('sources');
    expect(read.version).not.toHaveProperty('authorName');
  });

  // A source is what the model takes (version-source.rules.js): a file
  // holding another is refused whole, before the preview.
  it.each([
    ['whose address is no web link', { url: 'mailto:someone@example.test' }],
    ['whose title holds a line break', { title: 'Two\nlines' }],
    ['whose date is too long', { date: 'x'.repeat(31) }],
  ])('refuses a file with a source %s', (_case, change) => {
    const changed = clone(file);
    const [past] = changed.expertises[0].pastVersions;
    past.sources = [{ ...SOURCE, ...change }];

    expect(() => readSkillsExport(changed)).toThrow(
      expect.objectContaining({ status: 400 })
    );
  });

  it('drops a key of a source it does not know, as every other', () => {
    const changed = clone(file);
    changed.expertises[0].version.sources = [{ ...SOURCE, extra: 'x' }];

    expect(readSkillsExport(changed).expertises[0].version.sources).toEqual([
      SOURCE,
    ]);
  });
});
