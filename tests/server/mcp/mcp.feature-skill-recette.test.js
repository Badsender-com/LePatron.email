/**
 * @jest-environment ./tests/helpers/node-globals-environment.js
 */
'use strict';

// What the test of ADR 0037 on a deployed instance showed (epic #1805): a
// feature skill read by whoever manages the platform keeps none of the
// lines written for a task skill an assistant runs; a draft read by its
// name says why it is read, the drafts mode being off; and a field the
// template cites that this instance's code does not declare is told at the
// reading, as the publication would refuse it.

const harness = require('../../helpers/mcp-harness');
const f = require('../../helpers/mcp-fixtures');
const s = require('../../helpers/mcp-catalog-changes-seed');
const k = require('../../helpers/mcp-feature-skill-seed');

const PREHEADER = 'redaction.preheader-lines';
const CHECKLIST = 'qc.checklist';
const GRANT = 'grant-of-the-recette';

const feature = (label, status, fields = {}) =>
  s.version(label, status, {
    nature: 'feature',
    body: '',
    systemPrompt: 'Tu écris des pre-headers.',
    skillBody: '## Length\n\nUnder 90 characters.',
    inputSchemaId: 'genericTextInput',
    outputSchemaId: 'genericTextOutput',
    ...fields,
  });

// A feature skill whose active version cites only what the schema declares,
// and whose draft cites a field this instance's code does not declare yet.
const PREHEADER_SKILL = s.skill(
  PREHEADER,
  'Preheader generation',
  [
    feature('1.0', 'ACTIVE', {
      inputTemplate: 'Brief: {{input.prompt}}\n{{input.expertise}}',
      activatedAt: new Date('2026-11-02T08:00:00Z'),
      releaseNotes: 'First version.',
    }),
    feature('1.1', 'DRAFT', {
      inputTemplate:
        'Brief: {{input.prompt}}\nLangue : {{input.userLanguage}}\n{{input.expertise}}',
    }),
  ],
  { servedToAssistants: false }
);

const CHECKLIST_SKILL = s.skill(CHECKLIST, 'QC checklist', [
  s.version('1.0', 'ACTIVE', {
    body: '## [steps] Steps\n\n1. Read the email.',
    activatedAt: new Date('2026-11-03T08:00:00Z'),
  }),
  s.version('1.1', 'DRAFT', {
    body: '## [steps] Steps\n\n1. Read the email.\n2. Check the links.',
  }),
]);

const SEED = {
  ...k.SEED,
  skills: [...k.SEED.skills, PREHEADER_SKILL, CHECKLIST_SKILL],
};

const call = async (client, name, args) =>
  harness.answerOf(await client.callTool({ name, arguments: args }));
const fetchText = async (client, id, version) =>
  (
    await call(client, 'fetch', {
      id: `skill:${id}`,
      ...(version && { version }),
    })
  ).text;
const asConsultant = () =>
  harness.connectAs(f.ALICE, { group: f.PLATFORM_GROUP });

async function inDraftsMode() {
  harness.seed({
    ...SEED,
    connections: [
      {
        _id: '507f1f77bcf86cd799439f13',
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

const UNDECLARED_LINE = /`userLanguage` is cited by the template but not declared by this instance's code: publishing waits for the code that declares it\./;

describe('the test of ADR 0037 on a deployed instance', () => {
  beforeEach(() => harness.seed(SEED));
  afterEach(() => harness.disconnect());

  describe('a feature skill keeps none of the lines for running a task skill', () => {
    it.each([
      ['its active version', undefined],
      ['its draft', 'draft'],
    ])('reads %s without them', async (_case, version) => {
      const text = await fetchText(await asConsultant(), PREHEADER, version);

      expect(text).toMatch(/never run it yourself/i);
      expect(text).not.toMatch(/Before running it/);
      expect(text).not.toMatch(/report_retex/);
      expect(text).toMatch(/input\.expertise/);
    });

    it('keeps them for a task skill', async () => {
      const text = await fetchText(await asConsultant(), CHECKLIST);

      expect(text).toMatch(/report_retex/);
    });
  });

  describe('a draft says why it is read', () => {
    it('is read because the reader manages the platform, the drafts mode off', async () => {
      const text = await fetchText(await asConsultant(), PREHEADER, 'draft');

      expect(text).toMatch(
        /\*\*Draft 1\.1, not published\.\*\* Read because you manage the platform: the users of LePatron do not read it\./
      );
      expect(text).not.toMatch(/drafts mode is on/);
    });

    it('says so of a task skill’s draft too', async () => {
      const text = await fetchText(await asConsultant(), CHECKLIST, 'draft');

      expect(text).toMatch(/Read because you manage the platform/);
      expect(text).not.toMatch(/drafts mode is on/);
    });

    it('is served by the drafts mode when it is on', async () => {
      const text = await fetchText(await inDraftsMode(), CHECKLIST);

      expect(text).toMatch(/Served because the drafts mode is on/);
    });
  });

  describe('a field the template cites and the code does not declare', () => {
    it('is named under the input schema of the text', async () => {
      const text = await fetchText(await asConsultant(), PREHEADER, 'draft');

      expect(text).toMatch(UNDECLARED_LINE);
    });

    it('is named by compare_versions on the version compared to', async () => {
      const answer = await call(await asConsultant(), 'compare_versions', {
        kind: 'skill',
        id: PREHEADER,
        from: 'active',
        to: 'draft',
      });

      expect(answer.contract.undeclaredFields).toEqual(['userLanguage']);
    });

    it('is not told when the schema declares every field cited', async () => {
      const client = await asConsultant();

      const text = await fetchText(client, PREHEADER);
      const answer = await call(client, 'compare_versions', {
        kind: 'skill',
        id: k.SUBJECT_LINES,
        from: '1.0',
        to: '1.1',
      });

      expect(text).not.toMatch(/cited by the template but not declared/);
      expect(answer.contract).toBeDefined();
      expect(answer.contract.undeclaredFields).toBeUndefined();
    });
  });
});
