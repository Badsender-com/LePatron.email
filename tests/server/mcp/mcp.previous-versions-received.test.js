/**
 * @jest-environment ./tests/helpers/node-globals-environment.js
 */
'use strict';

// A previous version received by a follow of production or by a file
// import (ADR 0031) was published elsewhere: it is dated as received, not as
// published here, so list_changes never tells of it, while whoever manages
// the platform still reads it and compares it. One store stands for both
// instances, as in the follow's and the export's own tests.

const harness = require('../../helpers/mcp-harness');
const f = require('../../helpers/mcp-fixtures');
const h = require('../../helpers/mcp-version-history-seed');
const {
  exportForCopies,
} = require('../../../packages/server/ai-skill/services/skills-follow.format');
const {
  followProduction,
} = require('../../../packages/server/ai-skill/services/skills-follow.service');
const {
  exportSkills,
} = require('../../../packages/server/ai-skill/services/skills-export.service');
const {
  importSkills,
} = require('../../../packages/server/ai-skill/services/skills-import.service');

const FORMAT_2_ANSWER = require('../../helpers/fixtures/follow-format-2-prospect.json');

const ALICE = { id: f.ALICE, name: 'Alice', role: 'super_admin' };
const EMPTY = { ...f.SEED, expertises: [], skills: [] };
const clone = (value) => JSON.parse(JSON.stringify(value));

const call = async (client, name, args) =>
  harness.answerOf(await client.callTool({ name, arguments: args }));
const asConsultant = () =>
  harness.connectAs(f.ALICE, { group: f.PLATFORM_GROUP });
const changesOfProspect = async (client, since) =>
  (
    await call(client, 'list_changes', {
      since: new Date(since).toISOString(),
      kind: 'expertise',
    })
  ).changes.filter((change) => change.id === h.PROSPECT);
const fetchVersion = (client, version) =>
  call(client, 'fetch', { id: `expertise:${h.PROSPECT}`, version });
const compare = (client, from, to) =>
  call(client, 'compare_versions', {
    kind: 'expertise',
    id: h.PROSPECT,
    from,
    to,
  });

describe('a previous version received', () => {
  afterEach(() => harness.disconnect());

  it('by a follow, on a copy that already held the active version, tells nothing new and is read', async () => {
    harness.seed(h.SEED);
    const production = clone(await exportForCopies());
    // The copy followed production while it answered format 2: 2.1 alone.
    harness.seed(EMPTY);
    await followProduction({
      fetchExport: async () => clone(FORMAT_2_ANSWER),
      actor: ALICE,
    });
    const before = Date.now();

    await followProduction({
      fetchExport: async () => clone(production),
      actor: ALICE,
    });

    const client = await asConsultant();
    expect(await changesOfProspect(client, before)).toEqual([]);
    expect((await fetchVersion(client, '2.0')).text).toContain(
      'Under 50 characters.'
    );
    expect((await fetchVersion(client, '2.1')).text).toContain(
      'Under 45 characters.'
    );
    const comparison = await compare(client, '2.0', '2.1');
    expect(comparison.error).toBeUndefined();
    expect(comparison.releaseNotes.map((note) => note.version)).toEqual([
      '2.1',
    ]);
  });

  it('by an import, on a target whose earlier version stays active, tells no update and is read', async () => {
    harness.seed(h.SEED);
    const file = clone(
      await exportSkills(
        { expertiseIds: [h.PROSPECT] },
        { user: ALICE, origin: 'https://source.lepatron.example' }
      )
    );
    // The target holds 1.0 and 1.1, active.
    harness.seed({
      ...EMPTY,
      expertises: [
        {
          ...h.PROSPECT_EXPERTISE,
          activeVersion: { major: 1, minor: 1 },
          versions: [
            h.PROSPECT_EXPERTISE.versions[0],
            { ...h.PROSPECT_EXPERTISE.versions[1], status: 'ACTIVE' },
          ],
        },
      ],
    });
    const before = Date.now();

    const report = await importSkills(
      file,
      { expertiseIds: [h.PROSPECT] },
      { user: ALICE }
    );

    expect(report.updated.map((entry) => entry.version)).toEqual(['2.1']);
    const client = await asConsultant();
    expect(await changesOfProspect(client, before)).toEqual([]);
    const document = await fetchVersion(client, '2.0');
    expect(document.text).toContain('Under 50 characters.');
    expect(document.metadata.version).toBe('2.0');
  });
});
