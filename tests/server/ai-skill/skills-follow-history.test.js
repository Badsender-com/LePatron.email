/**
 * @jest-environment ./tests/helpers/node-globals-environment.js
 */
'use strict';

// The follow of a copy brings every published version (ADR 0031, epic
// #1662, amending ADR 0019): its number, content, release note, sources and
// pitch, so that a copy compares two versions as production does. The author
// travels as a name; the retex a version addressed stay behind. Every version
// received is dated by its arrival: the active one as published, the previous
// ones as received only, so the copy is told of the item once, never of a
// previous version. One store stands for both instances, as in the follow's
// own tests.

const { createMcpStore } = require('../../helpers/mcp-fake-models');

const store = createMcpStore();
jest.doMock(
  '../../../packages/server/common/models.common.js',
  () => store.models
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
const {
  exportForCopies,
} = require('../../../packages/server/ai-skill/services/skills-follow.format');
const {
  followProduction,
} = require('../../../packages/server/ai-skill/services/skills-follow.service');
const {
  changesOf,
} = require('../../../packages/server/mcp/mcp-catalog-changes');

const FORMAT_2_ANSWER = require('../../helpers/fixtures/follow-format-2-prospect.json');

const ALICE = { id: f.ALICE, name: 'Alice', role: 'super_admin' };
const SOURCE = {
  url: 'https://example.test/mobile-subject-lines',
  title: 'Subject lines on mobile',
  isReference: true,
};
const PITCH = 'Write prospecting emails that get an answer.';

// Production: the history seed, its versions written by Alice, 2.0
// addressing a retex, 2.1 sourced, the item pitched.
const PRODUCTION = {
  ...h.SEED,
  expertises: h.SEED.expertises.map((e) =>
    e.expertiseId === h.PROSPECT
      ? {
          ...e,
          pitch: PITCH,
          versions: e.versions.map((v) => ({
            ...v,
            createdBy: f.ALICE,
            ...(v.versionMajor === 2 &&
              v.versionMinor === 0 && {
                retexIds: ['507f1f77bcf86cd799439e01'],
              }),
            ...(v.status === 'ACTIVE' && { sources: [SOURCE] }),
          })),
        }
      : e
  ),
};
const EMPTY_COPY = { ...f.SEED, expertises: [], skills: [] };

const prospect = () =>
  store.stored('expertises').find((e) => e.expertiseId === h.PROSPECT);
const labels = (doc) =>
  doc.versions.map((v) => `${v.versionMajor}.${v.versionMinor} ${v.status}`);
const versionOf = (doc, label) =>
  doc.versions.find((v) => `${v.versionMajor}.${v.versionMinor}` === label);
const clone = (value) => JSON.parse(JSON.stringify(value));
const time = (date) => new Date(date).getTime();

// Turned on by #1747 (the follow of a copy brings every published version)
describe('the follow carries the published versions', () => {
  let production;
  beforeEach(async () => {
    store.seed(PRODUCTION);
    production = clone(await exportForCopies());
  });

  const follow = (seed, answer = production) => {
    store.seed(seed);
    return followProduction({
      fetchExport: async () => clone(answer),
      actor: ALICE,
    });
  };

  it("brings production's published versions with their numbers, and its draft", async () => {
    await follow(EMPTY_COPY);

    expect(labels(prospect())).toEqual([
      '1.0 ARCHIVED',
      '1.1 ARCHIVED',
      '2.0 ARCHIVED',
      '2.1 ACTIVE',
      '3.0 DRAFT',
    ]);
    expect(prospect().activeVersion).toEqual({ major: 2, minor: 1 });
  });

  it('brings each version with its content, release note and sources, and the pitch', async () => {
    await follow(EMPTY_COPY);

    expect(versionOf(prospect(), '1.1')).toMatchObject({
      body: h.BODY_1_1,
      releaseNotes: 'Shorter, no capitals.',
    });
    expect(versionOf(prospect(), '2.1').sources).toEqual([SOURCE]);
    expect(prospect().pitch).toBe(PITCH);
  });

  it('brings the author as a name, and leaves the retex behind', async () => {
    await follow(EMPTY_COPY);

    const version = versionOf(prospect(), '2.0');
    expect(version.authorName).toBe('Alice');
    expect(version.createdBy).toBeUndefined();
    expect(version.retexIds || []).toEqual([]);
  });

  it("replaces the copy's history with production's", async () => {
    // The copy first followed when production held only 1.0 and 1.1.
    store.seed({
      ...PRODUCTION,
      expertises: PRODUCTION.expertises.map((e) =>
        e.expertiseId === h.PROSPECT
          ? {
              ...e,
              activeVersion: { major: 1, minor: 1 },
              versions: e.versions
                .filter((v) => v.versionMajor === 1)
                .map((v) =>
                  v.versionMinor === 1 ? { ...v, status: 'ACTIVE' } : v
                ),
            }
          : e
      ),
    });
    const older = clone(await exportForCopies());
    await follow(EMPTY_COPY, older);

    await followProduction({
      fetchExport: async () => clone(production),
      actor: ALICE,
    });

    expect(labels(prospect())).toEqual([
      '1.0 ARCHIVED',
      '1.1 ARCHIVED',
      '2.0 ARCHIVED',
      '2.1 ACTIVE',
      '3.0 DRAFT',
    ]);
  });

  it('removes a previous version production no longer holds, and says it is no draft', async () => {
    await follow(EMPTY_COPY);
    const without = clone(production);
    const item = without.expertises.find((e) => e.expertiseId === h.PROSPECT);
    item.pastVersions = item.pastVersions.filter((v) => v.major !== 1);

    const report = await followProduction({
      fetchExport: async () => clone(without),
      actor: ALICE,
    });

    expect(labels(prospect())).toEqual([
      '2.0 ARCHIVED',
      '2.1 ACTIVE',
      '3.0 DRAFT',
    ]);
    expect(report.removed).toEqual([
      expect.objectContaining({
        id: h.PROSPECT,
        version: '1.0',
        scope: 'version',
      }),
      expect.objectContaining({
        id: h.PROSPECT,
        version: '1.1',
        scope: 'version',
      }),
    ]);
  });

  it('dates the active version as published by the follow, the previous ones as received', async () => {
    const before = Date.now();
    await follow(EMPTY_COPY);

    const active = versionOf(prospect(), '2.1');
    const previous = prospect().versions.filter((v) => v.status === 'ARCHIVED');
    expect(time(active.activatedAt)).toBeGreaterThanOrEqual(before);
    expect(active.receivedAt).toBeUndefined();
    previous.forEach((v) => {
      expect(v.activatedAt).toBeFalsy();
      expect(time(v.receivedAt)).toBe(time(active.activatedAt));
    });
  });

  it('is told once per item by the catalog changes of the copy', async () => {
    const before = Date.now();
    await follow(EMPTY_COPY);
    const doc = prospect();

    const changes = changesOf(
      'expertise',
      { ...doc, id: doc.expertiseId },
      { everyAudience: true, changelog: true, consultant: true },
      { since: before, until: Date.now() }
    );

    expect(changes.map((c) => [c.change, c.toVersion])).toEqual([
      ['created', '2.1'],
    ]);
  });

  it('carries the test cases of the active version only, and keeps them on a version it held', async () => {
    const BRIEF = { name: 'A brief', input: { brief: 'Sale' } };
    const tested = (skill) => ({
      ...skill,
      versions: skill.versions.map((v) => ({ ...v, testCases: [BRIEF] })),
    });
    const skillOf = () =>
      store.stored('skills').find((s) => s.skillId === h.PROSPECT_MAIL);
    // Production published 1.1 since the copy last followed it at 1.0.
    store.seed({
      ...h.SEED,
      skills: [
        tested({
          ...h.PROSPECT_SKILL,
          activeVersion: { major: 1, minor: 0 },
          versions: [{ ...h.PROSPECT_SKILL.versions[0], status: 'ACTIVE' }],
        }),
      ],
    });
    const older = clone(await exportForCopies());
    store.seed({ ...h.SEED, skills: [tested(h.PROSPECT_SKILL)] });
    const answer = clone(await exportForCopies());
    const [item] = answer.skills;
    expect(item.version.testCases).toEqual([BRIEF]);
    expect(item.pastVersions[0]).not.toHaveProperty('testCases');

    await follow(EMPTY_COPY, older);
    await followProduction({
      fetchExport: async () => clone(answer),
      actor: ALICE,
    });
    expect(labels(skillOf())).toEqual(['1.0 ARCHIVED', '1.1 ACTIVE']);
    expect(versionOf(skillOf(), '1.0').testCases).toEqual([BRIEF]);

    // A copy that never held 1.0 receives it without.
    await follow(EMPTY_COPY, answer);
    expect(versionOf(skillOf(), '1.0').testCases || []).toEqual([]);
  });

  it('refuses an item whose previous versions are repeated or not before its version, and follows the others', async () => {
    const answer = clone(production);
    const [item] = answer.expertises.filter(
      (e) => e.expertiseId === h.PROSPECT
    );
    item.pastVersions.push({ ...item.version });

    const report = await follow(EMPTY_COPY, answer);

    expect(report.failed).toContainEqual(
      expect.objectContaining({
        id: h.PROSPECT,
        field: expect.stringMatching(/\.pastVersions\.3$/),
      })
    );
    expect(prospect()).toBeUndefined();
    expect(report.created.length).toBeGreaterThan(0);
  });

  it('refuses an item whose previous version carries test cases', async () => {
    const answer = clone(production);
    answer.expertises = [];
    store.seed({ ...h.SEED, skills: [h.PROSPECT_SKILL] });
    answer.skills = clone(await exportForCopies()).skills;
    answer.skills[0].pastVersions[0].testCases = [];

    const report = await follow(EMPTY_COPY, answer);

    expect(report.failed.map((entry) => entry.id)).toContain(h.PROSPECT_MAIL);
  });

  // A real answer of format 2, before the history: the active version and
  // the draft only.
  it('still follows the active version from an answer of the previous format', async () => {
    await follow(EMPTY_COPY, FORMAT_2_ANSWER);

    expect(labels(prospect())).toEqual(['2.1 ACTIVE', '3.0 DRAFT']);
  });
});
