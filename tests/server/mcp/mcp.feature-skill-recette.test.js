/**
 * @jest-environment ./tests/helpers/node-globals-environment.js
 */
'use strict';

// What the test of ADR 0037 on a deployed instance showed (epic #1805): a
// feature skill read by whoever manages the platform, to change it, keeps
// none of the lines written for a skill an assistant runs, at any version; a
// draft read by its name says how it is read, whatever the drafts mode; and
// a field the template cites that this instance's code does not declare is
// told at the reading, as the publication would refuse it.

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

// A feature skill that applies expertises, with a previous version; its
// active version cites only what the schema declares, its draft a field
// this instance's code does not declare yet.
const PREHEADER_SKILL = s.skill(
  PREHEADER,
  'Preheader generation',
  [
    feature('1.0', 'ARCHIVED', {
      inputTemplate: 'Brief: {{input.prompt}}',
      activatedAt: new Date('2026-10-02T08:00:00Z'),
      releaseNotes: 'First version.',
    }),
    feature('1.1', 'ACTIVE', {
      inputTemplate: 'Brief: {{input.prompt}}\n{{input.expertise}}',
      activatedAt: new Date('2026-11-02T08:00:00Z'),
      releaseNotes: 'Applies the expertises.',
    }),
    feature('1.2', 'DRAFT', {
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

const NAMED_DRAFT = (label) =>
  new RegExp(
    `\\*\\*Draft ${label.replace(
      '.',
      '\\.'
    )}, not published\\.\\*\\* Read with version draft: the users of LePatron do not read it\\.`
  );

const UNDECLARED_LINE = /`userLanguage` is cited by the template but not declared by this instance's code: publishing waits for the code that declares it\./;

describe('the test of ADR 0037 on a deployed instance', () => {
  beforeEach(() => harness.seed(SEED));
  afterEach(() => harness.disconnect());

  describe('a feature skill read to change it keeps none of the lines for running it', () => {
    it.each([
      ['its active version', undefined],
      ['a previous version', '1.0'],
      ['its draft', 'draft'],
    ])('reads %s without them', async (_case, version) => {
      const text = await fetchText(await asConsultant(), PREHEADER, version);

      expect(text).toMatch(/never run it yourself/i);
      expect(text).not.toMatch(/Before running it|report_retex/);
    });

    it('says the feature gives the expertises it applies', async () => {
      const text = await fetchText(await asConsultant(), PREHEADER);

      expect(text).toMatch(/gives the expertises it applies itself/);
      expect(text).toMatch(/input\.expertise/);
    });

    it('keeps them for a task skill, at its active version', async () => {
      const client = await asConsultant();

      expect(await fetchText(client, CHECKLIST)).toMatch(/report_retex/);
    });

    it('keeps them for a feature skill an assistant runs, through its resource', async () => {
      const client = await harness.connectAs(f.FRANK);
      const { contents } = await client.readResource({
        uri: `lepatron://skills/${k.SPELLING}`,
      });

      expect(contents[0].text).toMatch(/report_retex/);
      expect(contents[0].text).not.toMatch(/never run it yourself/i);
    });
  });

  describe('a draft says how it is read', () => {
    it('is read with version draft, the drafts mode off', async () => {
      const text = await fetchText(await asConsultant(), PREHEADER, 'draft');

      expect(text).toMatch(NAMED_DRAFT('1.2'));
      expect(text).not.toMatch(/drafts mode is on/);
    });

    it('says so of a task skill’s draft too', async () => {
      const text = await fetchText(await asConsultant(), CHECKLIST, 'draft');

      expect(text).toMatch(NAMED_DRAFT('1.1'));
      expect(text).not.toMatch(/drafts mode is on/);
    });

    it('says so when read with version draft in the drafts mode', async () => {
      const text = await fetchText(await inDraftsMode(), CHECKLIST, 'draft');

      expect(text).toMatch(NAMED_DRAFT('1.1'));
      expect(text).not.toMatch(/drafts mode is on/);
    });

    it('is served by the drafts mode when it is on, and says so', async () => {
      const text = await fetchText(await inDraftsMode(), CHECKLIST);

      expect(text).toMatch(
        /\*\*Draft 1\.1, not published\.\*\* Served because the drafts mode is on/
      );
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
