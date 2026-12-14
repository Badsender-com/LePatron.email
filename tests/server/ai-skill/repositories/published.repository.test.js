/**
 * @jest-environment ./tests/helpers/node-globals-environment.js
 */
'use strict';

// What leaves LePatron of a skill or an expertise (ADR 0012): the active
// version of an active item, read alone, with the fields asked for. Against
// the fake models, which run the aggregation as MongoDB does.

const { createMcpStore } = require('../../../helpers/mcp-fake-models.js');
const {
  published,
  findPublished,
  findPublishedVersions,
  findTestCases,
} = require('../../../../packages/server/ai-skill/repositories/published.repository.js');

const version = (versionMajor, status, extra = {}) => ({
  versionMajor,
  versionMinor: 0,
  status,
  systemPrompt: `Prompt ${versionMajor}`,
  testCases: [{ name: 'a brief', input: { prompt: 'A long brief' } }],
  ...extra,
});
const SKILL = {
  _id: '507f1f77bcf86cd799439921',
  skillId: 'redaction.subject-ideas',
  title: 'Subject line ideas',
  status: 'ACTIVE',
  audience: 'all',
  activeVersion: { major: 2, minor: 0 },
  versions: [version(1, 'ARCHIVED'), version(2, 'ACTIVE'), version(3, 'DRAFT')],
};

describe('published.repository', () => {
  describe('published', () => {
    it('is the active version of an active item', () => {
      expect(published(SKILL)).toEqual({
        doc: SKILL,
        version: SKILL.versions[1],
      });
    });

    it.each([
      ['no item', null],
      ['a draft item', { ...SKILL, status: 'DRAFT' }],
      ['an item without an active version', { ...SKILL, activeVersion: {} }],
      [
        'an item whose active version is not ACTIVE',
        { ...SKILL, activeVersion: { major: 3, minor: 0 } },
      ],
    ])('is nothing for %s', (_case, doc) => {
      expect(published(doc)).toBeNull();
    });
  });

  describe('findPublished', () => {
    let LePatronSkills;

    beforeEach(() => {
      const store = createMcpStore();
      store.seed({
        skills: [
          SKILL,
          {
            ...SKILL,
            _id: '507f1f77bcf86cd799439922',
            skillId: 'qc.draft',
            status: 'DRAFT',
          },
        ],
      });
      ({ LePatronSkills } = store.models);
    });

    it('reads the active version alone, with the fields asked for only', async () => {
      const [found, ...others] = await findPublished(
        LePatronSkills,
        { audience: 'all' },
        { doc: ['skillId'], version: ['systemPrompt'] }
      );

      expect(others).toEqual([]);
      expect(found.doc).toEqual({
        _id: SKILL._id,
        skillId: SKILL.skillId,
        status: 'ACTIVE',
        activeVersion: SKILL.activeVersion,
        versions: [found.version],
      });
      expect(found.version).toEqual({
        versionMajor: 2,
        versionMinor: 0,
        status: 'ACTIVE',
        systemPrompt: 'Prompt 2',
      });
    });

    it.each([
      ['by name', { doc: [], version: ['testCases'] }],
      ['by a path inside', { doc: [], version: ['testCases.input'] }],
      ['through the history', { doc: ['versions'], version: [] }],
    ])(
      'never reads the test cases, even when asked %s',
      async (_case, fields) => {
        const spy = jest.spyOn(LePatronSkills, 'aggregate');

        const [found] = await findPublished(LePatronSkills, {}, fields);

        const [, , , { $project }] = spy.mock.calls[0][0];
        expect(Object.keys($project)).toEqual([
          'status',
          'activeVersion',
          'versions.versionMajor',
          'versions.versionMinor',
          'versions.status',
          'versions.activatedAt',
        ]);
        expect(found.version).not.toHaveProperty('testCases');
      }
    );
  });

  // The previous versions, for whoever may manage the platform (ADR 0031).
  describe('findPublishedVersions', () => {
    let LePatronSkills;

    beforeEach(() => {
      const store = createMcpStore();
      store.seed({
        skills: [
          {
            ...SKILL,
            versions: [
              version(1, 'ARCHIVED', { activatedAt: new Date('2026-10-01') }),
              // Received by a follow or an import: published elsewhere.
              version(2, 'ARCHIVED', { receivedAt: new Date('2026-10-02') }),
              // Archived without ever being published.
              version(3, 'ARCHIVED'),
              version(4, 'ACTIVE', { activatedAt: new Date('2026-10-03') }),
              version(5, 'DRAFT'),
            ],
            activeVersion: { major: 4, minor: 0 },
          },
        ],
      });
      ({ LePatronSkills } = store.models);
    });

    it('reads every version published, here or received, never a draft', async () => {
      const versions = await findPublishedVersions(
        LePatronSkills,
        { skillId: SKILL.skillId },
        ['systemPrompt']
      );

      expect(versions.map((v) => v.versionMajor)).toEqual([1, 2, 4]);
      expect(versions[1]).toEqual({
        versionMajor: 2,
        versionMinor: 0,
        status: 'ARCHIVED',
        receivedAt: new Date('2026-10-02'),
        systemPrompt: 'Prompt 2',
      });
    });

    it('never reads the test cases, even when asked by name', async () => {
      const versions = await findPublishedVersions(
        LePatronSkills,
        { skillId: SKILL.skillId },
        ['testCases', 'testCases.input']
      );

      versions.forEach((v) => expect(v).not.toHaveProperty('testCases'));
    });
  });

  // The one exception, for whoever manages the platform (ADR 0037).
  describe('findTestCases', () => {
    let LePatronSkills;

    beforeEach(() => {
      const store = createMcpStore();
      store.seed({
        skills: [
          {
            ...SKILL,
            versions: [
              version(1, 'ARCHIVED'),
              version(2, 'ACTIVE', {
                testCases: [{ name: 'two', input: { prompt: 'Two' } }],
              }),
              version(3, 'DRAFT', { testCases: undefined }),
            ],
          },
        ],
      });
      ({ LePatronSkills } = store.models);
    });

    it('reads the test cases of the versions named, in their order', async () => {
      const cases = await findTestCases(
        LePatronSkills,
        { skillId: SKILL.skillId },
        ['2.0', '1.0', '3.0', '9.0']
      );

      expect(cases).toEqual([
        [{ name: 'two', input: { prompt: 'Two' } }],
        [{ name: 'a brief', input: { prompt: 'A long brief' } }],
        [],
        [],
      ]);
    });

    it('reads none of a skill that does not exist', async () => {
      expect(
        await findTestCases(LePatronSkills, { skillId: 'nothing' }, ['1.0'])
      ).toEqual([[]]);
    });
  });
});
