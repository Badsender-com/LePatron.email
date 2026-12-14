/**
 * @jest-environment ./tests/helpers/node-globals-environment.js
 */
'use strict';

// The tools carry the usage skill, and writing waits for the person (ADR
// 0038, epic #1820). Some clients pass neither the server's instructions nor
// its resources: fetch reads the usage skill, and the tools an assistant
// calls first point to it. Reporting goes without asking, told in one line;
// creating, changing a draft and closing what others reported wait for the
// user's agreement in the conversation.

const fs = require('fs');
const path = require('path');
const { SkillsClient } = require('@modelcontextprotocol/client/ext/skills');
const harness = require('../../helpers/mcp-harness');
const f = require('../../helpers/mcp-fixtures');

const USAGE_ID = 'skill:using-lepatron';
const USAGE_URI = 'skill://lepatron/using-lepatron/SKILL.md';
const POINTER = 'Read the usage skill first: fetch skill:using-lepatron.';
const ENTRY_TOOLS = [
  'search',
  'fetch',
  'find_skills',
  'find_applicable_expertises',
  'list_workspaces',
  'list_mailings',
];
const AFTER_AGREEMENT = [
  'create_expertise',
  'create_task_skill',
  'propose_expertise_change',
  'propose_skill_change',
  'dismiss_retex',
  'resolve_usage_report',
];
// The two other kinds of writing (ADR 0038): reporting, told in one line,
// and publishing or opening, through the form or the confirmation key.
const REPORTS = [
  'report_retex',
  'report_usage',
  'submit_feedback',
  'use_drafts',
];
const FORM_OR_KEY = ['publish_draft', 'set_audience'];
const AGREED = /only once the user agreed to it in the conversation/i;
const WRITE = ['mcp:read', 'skills:write'];

// A skill a database already holds under the usage skill's name, as a
// task skill served to every company: the code alone serves that name.
const storedUnder = (skillId, _id) => ({
  _id,
  skillId,
  title: 'Using LePatron, as stored',
  description: 'How to use LePatron, written before the name was reserved.',
  category: 'qc',
  status: 'ACTIVE',
  audience: 'all',
  activeVersion: { major: 1, minor: 0 },
  versions: [
    {
      versionMajor: 1,
      versionMinor: 0,
      status: 'ACTIVE',
      nature: 'task',
      procedure: '## [steps] Steps\n\n1. A stored procedure.',
      activatedAt: f.daysFrom(-10),
    },
  ],
});
const STORED = [
  storedUnder('using-lepatron', '507f1f77bcf86cd799439a01'),
  storedUnder('using_lepatron', '507f1f77bcf86cd799439a02'),
];
const seedStored = () =>
  harness.seed({ ...f.SEED, skills: [...f.SKILLS, ...STORED] });

const call = async (client, name, args) =>
  harness.answerOf(await client.callTool({ name, arguments: args }));
const asWriter = () =>
  harness.connectAs(f.ALICE, { group: f.PLATFORM_GROUP, scopes: WRITE });
const asConsultant = () =>
  harness.connectAs(f.ALICE, { group: f.PLATFORM_GROUP });
const descriptionsOf = async (client) =>
  Object.fromEntries(
    (await client.listTools()).tools.map((t) => [t.name, t.description])
  );
const {
  AFTER_AGREEMENT_RULE,
  withGuidance,
} = require('../../../packages/server/mcp/mcp-guidance.js');

// As it is served, its rules in place.
const USAGE_TEXT = withGuidance(
  fs.readFileSync(
    path.join(__dirname, '../../../packages/server/mcp/usage-skill.md'),
    'utf8'
  )
);

describe('the usage skill everywhere, and writing after agreement', () => {
  beforeEach(() => harness.seed(f.SEED));
  afterEach(() => harness.disconnect());

  describe('what already holds', () => {
    it.each([
      ['a regular user', () => harness.connectAs(f.FRANK)],
      ['a super admin', () => asConsultant()],
    ])(
      'never lists to %s a skill stored under the usage skill’s name',
      async (_case, connect) => {
        seedStored();
        const client = await connect();

        const { skills } = await call(client, 'find_skills', {});
        const { results } = await call(client, 'search', { query: 'lepatron' });
        const { resources } = await client.listResources();

        const listed = [
          ...skills.map((s) => s.skillId),
          ...results.map((r) => r.id),
          ...resources.map((r) => r.uri),
        ];
        expect(listed.filter((id) => /using.lepatron/.test(id))).toEqual([
          USAGE_URI,
        ]);
      }
    );

    it('reads no skill stored under that name as a resource', async () => {
      seedStored();
      const client = await harness.connectAs(f.FRANK);

      await expect(
        client.readResource({ uri: 'lepatron://skills/using_lepatron' })
      ).rejects.toThrow();
    });

    it('installs the usage skill alone under its name, never a stored one', async () => {
      seedStored();
      const client = await harness.connectModernAs(f.FRANK);
      const skills = new SkillsClient(client);

      const listing = await skills.list();
      const named = listing.skills.filter(
        (s) => s.frontmatter.name === 'using-lepatron'
      );
      const { body } = await skills.read(named[0]);

      expect(named).toHaveLength(1);
      expect(body).toContain('# Using LePatron');
      expect(body).not.toContain('A stored procedure');
    });
  });

  // Turned on by #1822 (fetch reads the usage skill, and its name is reserved)
  describe('fetch reads the usage skill, and its name is reserved', () => {
    it.each([
      ['a regular user', () => harness.connectAs(f.FRANK)],
      ['a company admin', () => harness.connectAs(f.ERIN)],
      ['a super admin', () => asConsultant()],
    ])(
      'serves %s the usage skill, as its resource serves it',
      async (_case, connect) => {
        const client = await connect();

        const document = await call(client, 'fetch', { id: USAGE_ID });
        const resource = (await client.readResource({ uri: USAGE_URI }))
          .contents[0].text;

        expect(document.title).toBe('Using LePatron');
        expect(document.metadata).toEqual({
          shipsWithCode: true,
          publication: 'none',
        });
        expect(document.text).toBe(resource);
        expect(document.text).toContain('# Using LePatron');
      }
    );

    it('answers the usage skill, never a skill stored under its name', async () => {
      seedStored();

      const document = await call(await asConsultant(), 'fetch', {
        id: USAGE_ID,
      });

      expect(document.text).toContain('# Using LePatron');
      expect(document.text).not.toContain('A stored procedure');
    });

    it('says where to read it, in the instructions and in fetch', async () => {
      const client = await harness.connectAs(f.FRANK);
      const descriptions = await descriptionsOf(client);

      expect(client.getInstructions()).toContain(
        `read ${USAGE_URI}, or fetch ${USAGE_ID},`
      );
      expect(descriptions.fetch).toMatch(
        /skill:using-lepatron is the usage skill, which ships with LePatron's code: it has no version and no publication/
      );
    });

    it('reads no version of the usage skill, which ships with the code', async () => {
      seedStored();

      const answer = await call(await asConsultant(), 'fetch', {
        id: USAGE_ID,
        version: '1.0',
      });

      expect(answer.error).toMatch(
        /no versions: it ships with LePatron's code/
      );
      expect(answer.error).toMatch(/Code: INVALID_ARGUMENTS\.$/);
    });

    it('refuses to create a task skill of the catalog under its name', async () => {
      const answer = await call(await asWriter(), 'create_task_skill', {
        skillId: 'using-lepatron',
        title: 'A skill that would hide the usage skill',
        category: 'qc',
        procedure: '## [steps] Steps\n\n1. Read.',
        changelog: 'First draft',
      });

      // A sentence the assistant acts on, not the code the back office
      // translates.
      expect(answer.error).toMatch(/"using-lepatron" is reserved/);
      expect(answer.error).not.toMatch(/SKILL_ID_RESERVED/);
      expect(answer.error).toMatch(/Code: INVALID_ARGUMENTS\.$/);
    });
  });

  // Turned on by #1823 (the entry tools point to the usage skill)
  describe('the entry tools point to the usage skill', () => {
    it('says it in the description of each tool an assistant calls first', async () => {
      const descriptions = await descriptionsOf(
        await harness.connectAs(f.FRANK)
      );

      ENTRY_TOOLS.forEach((name) =>
        expect(descriptions[name]).toContain(POINTER)
      );
    });

    it('says it there only, not in every tool', async () => {
      const descriptions = await descriptionsOf(await asWriter());

      const pointing = Object.keys(descriptions)
        .filter((name) => descriptions[name].includes(POINTER))
        .sort();
      expect(pointing).toEqual([...ENTRY_TOOLS].sort());
    });
  });

  // Turned on by #1824 (writing waits for the person's agreement)
  describe('writing waits for the person’s agreement', () => {
    it.each([
      ['with the scope that writes skills', () => asWriter()],
      ['without it', () => asConsultant()],
    ])(
      'no longer tells a super admin %s to write without asking',
      async (_case, connect) => {
        const instructions = (await connect()).getInstructions();

        expect(instructions).not.toMatch(/without asking/i);
        expect(instructions).not.toMatch(/at once/i);
        expect(instructions).toMatch(/in one line/i);
      }
    );

    it('tells a super admin who may write to offer the change on convergence, and write it once the user agrees', async () => {
      const instructions = (await asWriter()).getInstructions();

      expect(instructions).toMatch(/offer the change/i);
      expect(instructions).toMatch(/once the user agrees/i);
      expect(instructions).toMatch(/addressesRetex/);
    });

    it('says in each writing tool that drafts or closes that it waits for the user’s agreement', async () => {
      const descriptions = await descriptionsOf(await asWriter());

      AFTER_AGREEMENT.forEach((name) =>
        expect(descriptions[name]).toMatch(AGREED)
      );
      ['report_usage', 'report_retex', 'use_drafts'].forEach((name) =>
        expect(descriptions[name]).not.toMatch(AGREED)
      );
    });

    // The rule is written once (mcp-guidance.js): every place says it in the
    // same words.
    it.each([
      ['with the scope that writes skills', () => asWriter(), AFTER_AGREEMENT],
      [
        'without it',
        () => asConsultant(),
        ['dismiss_retex', 'resolve_usage_report'],
      ],
    ])(
      'tells a super admin %s the agreement rule, of each tool that waits for it',
      async (_case, connect, tools) => {
        const instructions = (await connect()).getInstructions();

        expect(instructions).toContain(AFTER_AGREEMENT_RULE);
        tools.forEach((name) => expect(instructions).toContain(name));
      }
    );

    it('says the agreement rule in the usage skill as the tools say it', async () => {
      const document = await call(await harness.connectAs(f.FRANK), 'fetch', {
        id: USAGE_ID,
      });
      const descriptions = await descriptionsOf(await asWriter());

      expect(document.text).toContain(AFTER_AGREEMENT_RULE);
      AFTER_AGREEMENT.forEach((name) =>
        expect(descriptions[name]).toContain(AFTER_AGREEMENT_RULE)
      );
    });

    // A new writing tool cannot escape the rule: it takes one of the three
    // kinds before it is registered.
    it('puts every tool that writes in one kind of writing, and one only', async () => {
      const { tools } = await (await asWriter()).listTools();
      const kinds = [REPORTS, AFTER_AGREEMENT, FORM_OR_KEY];

      const writing = tools
        .filter((tool) => tool.annotations?.readOnlyHint !== true)
        .map((tool) => tool.name);

      expect(writing.length).toBeGreaterThan(0);
      writing.forEach((name) =>
        expect([
          name,
          kinds.filter((kind) => kind.includes(name)).length,
        ]).toEqual([name, 1])
      );
      expect([...kinds.flat()].sort()).toEqual([...writing].sort());
    });

    it('gives the three kinds of writing in the usage skill', () => {
      expect(USAGE_TEXT).toMatch(/without asking[\s\S]*report_usage/i);
      expect(USAGE_TEXT).toMatch(AGREED);
      expect(USAGE_TEXT).toMatch(/propose_skill_change[\s\S]*agreed/i);
      expect(USAGE_TEXT).toMatch(/publish_draft[\s\S]*(form|key)/i);
    });
  });
});
