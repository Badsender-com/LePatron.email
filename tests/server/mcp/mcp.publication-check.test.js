/**
 * @jest-environment ./tests/helpers/node-globals-environment.js
 */
'use strict';

// Checking a publication without another tool (ADR 0031, epic #1662): `fetch`
// and `find_skills` say where an item's publication stands, its status, its
// active version and when it was published, as the reader sees it, whatever
// version they read (a draft, in the drafts mode).

const harness = require('../../helpers/mcp-harness');
const f = require('../../helpers/mcp-fixtures');
const h = require('../../helpers/mcp-version-history-seed');

const SUBJECT_LINES = 'redaction.subject-line'; // 2.1 active, 3.0 draft
const DARK_MODE = 'design.dark-mode'; // never published
const SUBJECT_LINES_PUBLISHED = '2026-11-16T22:47:00.000Z';

const SEED = {
  ...h.SEED,
  expertises: h.SEED.expertises.map((e) =>
    e.expertiseId === SUBJECT_LINES
      ? {
          ...e,
          versions: e.versions.map((v) =>
            v.status === 'ACTIVE'
              ? { ...v, activatedAt: new Date(SUBJECT_LINES_PUBLISHED) }
              : v
          ),
        }
      : e
  ),
};

const call = async (client, name, args) =>
  harness.answerOf(await client.callTool({ name, arguments: args }));
const fetchItem = async (client, id) =>
  (await call(client, 'fetch', { id })).metadata;

// A super admin of the platform company, in the drafts mode.
async function inDraftsMode() {
  const GRANT = 'grant-of-the-drafts';
  harness.seed({
    ...SEED,
    connections: [
      {
        _id: '507f1f77bcf86cd799439f03',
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

// Turned on by #1746 (fetch and find_skills tell whether a publication went through)
describe('checking a publication', () => {
  beforeEach(() => harness.seed(SEED));
  afterEach(() => harness.disconnect());

  it('is answered by fetch: status, active version and publication date', async () => {
    const metadata = await fetchItem(
      await harness.connectAs(f.FRANK),
      `expertise:${SUBJECT_LINES}`
    );

    expect(metadata.publication).toEqual({
      status: 'active',
      version: '2.1',
      publishedAt: SUBJECT_LINES_PUBLISHED,
    });
  });

  it('is answered by find_skills for each skill', async () => {
    const { skills } = await call(
      await harness.connectAs(f.FRANK),
      'find_skills',
      {}
    );

    expect(
      skills.find((sk) => sk.skillId === h.PROSPECT_MAIL).publication
    ).toEqual({
      status: 'active',
      version: '1.1',
      publishedAt: '2026-11-12T08:00:00.000Z',
    });
  });

  it('dates for a client the first version it saw by the opening', async () => {
    harness.seed({
      ...SEED,
      skills: SEED.skills.map((sk) =>
        sk.skillId === h.PROSPECT_MAIL
          ? {
              ...sk,
              activeVersion: { major: 1, minor: 0 },
              versions: [{ ...sk.versions[0], status: 'ACTIVE' }],
            }
          : sk
      ),
    });

    const metadata = await fetchItem(
      await harness.connectAs(f.FRANK),
      `skill:${h.PROSPECT_MAIL}`
    );

    expect(metadata.publication).toEqual({
      status: 'active',
      version: '1.0',
      publishedAt: h.OPENED,
    });
  });

  it('tells in the drafts mode the active publication apart from the draft read', async () => {
    const metadata = await fetchItem(
      await inDraftsMode(),
      `expertise:${SUBJECT_LINES}`
    );

    expect(metadata).toMatchObject({
      version: '3.0',
      draft: true,
      publication: {
        status: 'active',
        version: '2.1',
        publishedAt: SUBJECT_LINES_PUBLISHED,
      },
    });
  });

  it('says an item never published is unpublished, with no version nor date', async () => {
    const metadata = await fetchItem(
      await inDraftsMode(),
      `expertise:${DARK_MODE}`
    );

    expect(metadata.publication).toEqual({
      status: 'unpublished',
      version: null,
      publishedAt: null,
    });
  });
});
