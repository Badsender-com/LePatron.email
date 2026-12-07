/**
 * @jest-environment ./tests/helpers/node-globals-environment.js
 */
'use strict';

// Whoever manages the platform reads the feature skills through MCP (ADR
// 0037, epic #1805): a super admin fetches every feature skill, its skill
// contract and test cases included, at its active version, a previous one or
// its draft, whatever the token's scopes. Nothing opens to anyone else: a
// feature skill not marked for assistants stays not found, and one marked
// keeps the text it has today.

const fs = require('fs');
const path = require('path');
const harness = require('../../helpers/mcp-harness');
const f = require('../../helpers/mcp-fixtures');
const h = require('../../helpers/mcp-version-history-seed');
const k = require('../../helpers/mcp-feature-skill-seed');
const s = require('../../helpers/mcp-catalog-changes-seed');

const SEED = {
  ...k.SEED,
  expertises: [...k.SEED.expertises, h.PROSPECT_EXPERTISE],
};

const call = async (client, name, args) =>
  harness.answerOf(await client.callTool({ name, arguments: args }));
const fetchSkill = (client, id, version) =>
  call(client, 'fetch', { id: `skill:${id}`, ...(version && { version }) });
const readError = async (client, uri) => {
  try {
    await client.readResource({ uri });
  } catch (err) {
    return err.message;
  }
  throw new Error(`${uri} was read`);
};
// A super admin of the platform company, with a token that cannot write
// skills (the harness's default scope), connected to it or to a client.
const asConsultant = () =>
  harness.connectAs(f.ALICE, { group: f.PLATFORM_GROUP });
const asConsultantOfClient = () =>
  harness.connectAs(f.ALICE, { group: f.CLIENT_GROUP });
const NOT_A_SUPER_ADMIN = [
  ['a regular user', f.FRANK],
  ['a company admin', f.ERIN],
  ['a technical admin', f.TESS],
  ['a writer', f.WREN],
  ['a reviewer', f.REX],
];
const EVERY_ROLE = [['a super admin', f.ALICE], ...NOT_A_SUPER_ADMIN];
const NEVER_RUN = /read it to change it, never run it yourself/i;

describe('reading a feature skill', () => {
  beforeEach(() => harness.seed(SEED));
  afterEach(() => harness.disconnect());

  describe('nothing opens to anyone else', () => {
    it.each(NOT_A_SUPER_ADMIN)(
      'answers %s a feature skill not marked for assistants as not found, at any version or its draft',
      async (_case, userId) => {
        const client = await harness.connectAs(userId);
        const unknown = (await fetchSkill(client, 'redaction.nothing')).error;

        expect(unknown).toMatch(/not found/i);
        for (const version of [undefined, '1.0', '1.1', 'draft']) {
          // eslint-disable-next-line no-await-in-loop
          const answer = await fetchSkill(client, k.SUBJECT_LINES, version);
          expect(answer.error).toBe(unknown);
        }
        expect(
          await readError(client, `lepatron://skills/${k.SUBJECT_LINES}`)
        ).toBe(`Resource not found: lepatron://skills/${k.SUBJECT_LINES}`);
      }
    );

    it.each(EVERY_ROLE)(
      'answers %s the version resources of a feature skill not marked for assistants as not found',
      async (_case, userId) => {
        const client = await harness.connectAs(userId);

        for (const version of ['1.1', '1.0', 'draft']) {
          const uri = `lepatron://skills/${k.SUBJECT_LINES}/versions/${version}`;
          // eslint-disable-next-line no-await-in-loop
          expect(await readError(client, uri)).toBe(
            `Resource not found: ${uri}`
          );
        }
      }
    );

    it('never serves a draft through a version resource, a task skill’s included', async () => {
      const uri = `lepatron://expertises/${h.PROSPECT}/versions/draft`;

      expect(await readError(await asConsultant(), uri)).toBe(
        `Resource not found: ${uri}`
      );
    });

    it.each(NOT_A_SUPER_ADMIN)(
      'serves %s a feature skill marked for assistants as today: its prompt and body, no contract',
      async (_case, userId) => {
        const answer = await fetchSkill(
          await harness.connectAs(userId),
          k.SPELLING
        );

        expect(answer.text).toContain('Corrige l’orthographe.');
        expect(answer.text).toContain('Keep the tone.');
        const served = JSON.stringify(answer);
        expect(served).not.toContain('Text to correct');
        expect(served).not.toContain('a missing accent');
        expect(served).not.toContain('genericTextInput');
        expect(served).not.toContain('temperature');
        expect(answer.text).not.toMatch(NEVER_RUN);
      }
    );

    it.each(NOT_A_SUPER_ADMIN)(
      'keeps the refusal opaque to %s, on a draft as on a version',
      async (_case, userId) => {
        const client = await harness.connectAs(userId);
        const unknown = (
          await call(client, 'fetch', { id: 'expertise:redaction.nothing' })
        ).error;

        const draft = await call(client, 'fetch', {
          id: `expertise:${h.PROSPECT}`,
          version: 'draft',
        });
        expect(draft.error).toBe(unknown);
        expect(draft.error).not.toMatch(/published versions|draft:/);
      }
    );

    it('gives anyone else no id to read a feature skill in list_changes', async () => {
      const answer = await call(
        await harness.connectAs(f.FRANK),
        'list_changes',
        {
          since: '2026-09-01',
          until: '2026-11-30',
        }
      );

      expect(answer.changes.map((c) => c.id)).not.toContain(k.SUBJECT_LINES);
      answer.changes.forEach((change) =>
        expect(change).not.toHaveProperty('fetchId')
      );
    });
  });

  describe('a super admin fetches a feature skill at its active version, with its skill contract', () => {
    it('reads it with a token that cannot write skills, opening on what it is for', async () => {
      const answer = await fetchSkill(await asConsultant(), k.SUBJECT_LINES);

      expect(answer.text).toMatch(NEVER_RUN);
      expect(answer.text).toContain('Tu écris des objets d’email.');
      expect(answer.text).toContain('Under 45 characters.');
      expect(answer.text).not.toContain('Under 60 characters.');
      expect(answer.metadata.version).toBe('1.1');
    });

    it('gives the input template, the schema summarised and the output contract', async () => {
      const { text } = await fetchSkill(await asConsultant(), k.SUBJECT_LINES);

      expect(text).toContain('Brief: {{prompt}}\nContext: {{context}}');
      expect(text).toContain('genericTextInput');
      expect(text).toMatch(/prompt\b.*\brequired/);
      expect(text).toMatch(/context\b.*\boptional/);
      expect(text).toContain('genericTextOutput');
      expect(text).toMatch(/"text"/);
    });

    it('gives the model parameters, and the draft there is', async () => {
      const { text } = await fetchSkill(await asConsultant(), k.SUBJECT_LINES);

      expect(text).toMatch(/temperature\D+0\.4/);
      expect(text).toMatch(/maxTokens\D+300/);
      expect(text).toMatch(/topP\D+0\.9/);
      expect(text).toMatch(/draft 1\.2/i);
      expect(text).not.toContain('Tone: {{tone}}');
    });

    it('is read through a client company’s connection, for an item that company sees', async () => {
      const answer = await fetchSkill(
        await asConsultantOfClient(),
        k.SUBJECT_LINES
      );

      expect(answer.text).toContain('Brief: {{prompt}}');
    });

    it('says in fetch’s description and in the usage skill how a feature skill is read', async () => {
      const { tools } = await (await asConsultant()).listTools();
      const usage = fs.readFileSync(
        path.join(__dirname, '../../../packages/server/mcp/usage-skill.md'),
        'utf8'
      );

      expect(tools.find((t) => t.name === 'fetch').description).toMatch(
        /feature skill[\s\S]*never run/i
      );
      expect(usage).toMatch(/feature skill[\s\S]*never run/i);
    });
  });

  describe('a super admin reads a feature skill’s test cases', () => {
    it('reads every test case of the version, whole', async () => {
      const { text } = await fetchSkill(await asConsultant(), k.SUBJECT_LINES);

      expect(text).toContain('short brief');
      expect(text).toContain('Soldes : -40 %');
      expect(text).toContain('with context');
      expect(text).toContain('Fournitures scolaires');
      expect(text).toContain('The context shapes the promise.');
      expect(text).not.toContain('Soldes : -30 %');
    });

    it('cuts a test case over the bound, and says so', async () => {
      const { text } = await fetchSkill(await asConsultant(), k.SUBJECT_LINES);

      expect(text).toContain('long brief');
      expect(text).toContain('Un brief très long.');
      expect(text).not.toContain(k.LONG_BRIEF);
      expect(text).toMatch(/long brief[\s\S]*cut/i);
    });
  });

  describe('list_changes gives a super admin the id to fetch a feature skill', () => {
    it('lists a feature skill with its fetch id, no resource, and that id reads it', async () => {
      const client = await asConsultant();
      const { changes } = await call(client, 'list_changes', {
        since: '2026-11-01',
        until: '2026-11-30',
      });
      const change = changes.find((c) => c.id === k.SUBJECT_LINES);

      expect(change.fetchId).toBe(`skill:${k.SUBJECT_LINES}`);
      expect(change.uri).toBeUndefined();
      expect(
        (await call(client, 'fetch', { id: change.fetchId })).text
      ).toContain('Brief: {{prompt}}');
    });

    it('gives a task skill published then withdrawn from a client company no fetch id, through that company’s connection', async () => {
      const WITHDRAWN = 'qc.withdrawn-task';
      harness.seed({
        ...SEED,
        skills: [
          ...SEED.skills,
          s.skill(
            WITHDRAWN,
            'Withdrawn task',
            [
              s.version('1.0', 'ACTIVE', {
                activatedAt: new Date('2026-11-05T08:00:00Z'),
              }),
            ],
            {
              audience: 'platform',
              audienceHistory: [
                s.opened('2026-11-05T09:00:00Z'),
                s.closed('2026-11-12T09:00:00Z'),
              ],
            }
          ),
        ],
      });

      const { changes } = await call(
        await asConsultantOfClient(),
        'list_changes',
        { since: '2026-11-01', until: '2026-11-30' }
      );
      const told = changes.filter((c) => c.id === WITHDRAWN);

      expect(told.map((c) => c.change)).toEqual(
        expect.arrayContaining(['created', 'withdrawn'])
      );
      told.forEach((change) => {
        expect(change).not.toHaveProperty('fetchId');
        expect(change).not.toHaveProperty('uri');
      });
    });

    it('gives a feature skill marked for assistants a resource, no fetch id', async () => {
      const { changes } = await call(await asConsultant(), 'list_changes', {
        since: '2026-10-01',
        until: '2026-11-30',
      });
      const change = changes.find((c) => c.id === k.SPELLING);

      expect(change.uri).toBe(`lepatron://skills/${k.SPELLING}`);
      expect(change).not.toHaveProperty('fetchId');
    });
  });
});
