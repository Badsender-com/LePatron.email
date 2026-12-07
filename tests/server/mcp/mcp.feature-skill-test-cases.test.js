/**
 * @jest-environment ./tests/helpers/node-globals-environment.js
 */
'use strict';

// Writing a feature skill's test cases from an assistant: propose_skill_change
// takes the whole list of the draft's cases, which the publication guard
// replays before and after (ADR 0019). A case citing a field this instance's
// input schema does not declare is written, and told: it may come before the
// code, as the input template may.

const harness = require('../../helpers/mcp-harness');
const f = require('../../helpers/mcp-fixtures');
const k = require('../../helpers/mcp-feature-skill-seed');

const WRITE = ['mcp:read', 'skills:write'];
const SPELLING = k.SPELLING; // 1.0 active, one case, genericTextInput

const ACCENT = { name: 'a missing accent', input: { prompt: 'a tous' } };
const TWO_CASES = [
  {
    name: 'today’s call',
    input: { prompt: 'Bonjour a tous' },
    expectedOutput: { text: 'Bonjour à tous' },
  },
  {
    name: 'with a context',
    input: { prompt: 'Ca marche', context: 'Un objet d’email' },
    notes: 'The context does not change the correction.',
  },
];

const asAuthor = () =>
  harness.connectAs(f.ALICE, { group: f.PLATFORM_GROUP, scopes: WRITE });
const call = async (client, name, args) => {
  const result = await client.callTool({ name, arguments: args });
  const answer = harness.answerOf(result);
  if (result.isError) return answer;
  return { ...answer, text: result.content.map((p) => p.text).join('\n') };
};
const propose = (client, args) =>
  call(client, 'propose_skill_change', {
    skillId: SPELLING,
    changelog: 'Ajoute des cas de test',
    ...args,
  });
const fetchText = async (client, version) =>
  (
    await call(client, 'fetch', {
      id: `skill:${SPELLING}`,
      ...(version && { version }),
    })
  ).text;
const storedVersions = () =>
  harness.stored('skills').find((s) => s.skillId === SPELLING).versions;
const draftCases = () =>
  storedVersions().find((v) => v.status === 'DRAFT').testCases;

describe('writing a feature skill’s test cases from an assistant', () => {
  beforeEach(() => harness.seed(k.SEED));
  afterEach(() => harness.disconnect());

  it('writes them on the draft, read back by fetch, the active version unchanged', async () => {
    const client = await asAuthor();

    const answer = await propose(client, { testCases: TWO_CASES });
    const draft = await fetchText(client, 'draft');
    const active = await fetchText(client);

    expect(answer).toMatchObject({ version: '1.1', status: 'draft' });
    expect(answer.text).toMatch(/2 test cases/);
    expect(draft).toMatch(/Name: \W*today’s call/);
    expect(draft).toMatch(/Name: \W*with a context/);
    expect(active).toMatch(/Name: \W*a missing accent/);
    expect(active).not.toMatch(/today’s call/);
  });

  it('replaces the cases with the list given, and keeps them without one', async () => {
    const client = await asAuthor();
    await propose(client, { testCases: TWO_CASES });

    await propose(client, { testCases: [ACCENT] });
    const replaced = draftCases().map(({ name }) => name);
    await propose(client, {
      skillBody: '## Rules\n\nKeep the tone and the length.',
      changelog: 'Garde la longueur',
    });
    const kept = draftCases().map(({ name }) => name);

    expect(replaced).toEqual(['a missing accent']);
    expect(kept).toEqual(['a missing accent']);
  });

  it('erases them with an empty list', async () => {
    const client = await asAuthor();
    await propose(client, { testCases: TWO_CASES });

    await propose(client, { testCases: [] });

    expect(draftCases()).toEqual([]);
  });

  it.each([
    ['a name', { input: { prompt: 'a tous' } }, /case 2.*name/i],
    ['an input', { name: 'no input' }, /case 2 \("no input"\).*input/i],
  ])(
    'refuses a case without %s, and writes nothing',
    async (_what, incomplete, said) => {
      const answer = await propose(await asAuthor(), {
        testCases: [ACCENT, incomplete],
      });

      expect(answer.error).toMatch(said);
      expect(storedVersions().map((v) => v.status)).toEqual(['ACTIVE']);
    }
  );

  it('refuses test cases on a task skill', async () => {
    const client = await asAuthor();
    await call(client, 'create_task_skill', {
      skillId: 'qc.read-sending-report',
      title: 'Read a sending report',
      category: 'qc',
      procedure: '## [steps] Steps\n\n1. Describe the report.',
      changelog: 'First draft',
    });

    const answer = await propose(client, {
      skillId: 'qc.read-sending-report',
      testCases: [ACCENT],
    });

    expect(answer.error).toMatch(/A task skill has no test case/);
  });

  describe('a case the instance’s input schema does not accept', () => {
    it('is written, and told', async () => {
      const answer = await propose(await asAuthor(), {
        testCases: [
          ACCENT,
          {
            name: 'in English',
            input: { prompt: 'Helo', userLanguage: 'en' },
          },
        ],
      });

      expect(answer.text).toMatch(
        /Case "in English": `userLanguage` is not declared by this instance's input schema: the guard will answer INPUT_INVALID until the code that declares it is deployed\./
      );
      expect(draftCases()).toHaveLength(2);
    });

    it('is not told of a case that fits, its expertise left to the guard', async () => {
      const answer = await propose(await asAuthor(), {
        testCases: [
          ...TWO_CASES,
          {
            name: 'recorded with its expertise',
            input: { prompt: 'a tous', expertise: [] },
          },
        ],
      });

      expect(answer.text).not.toMatch(/INPUT_INVALID/);
    });
  });

  // Every role, as a right is tested (AGENTS.md): only whoever manages the
  // platform, connected to the platform company with the write scope, writes.
  it.each([
    ['a company admin', f.ERIN],
    ['a tech admin', f.TESS],
    ['a regular user', f.FRANK],
    ['a writer', f.WREN],
    ['a reviewer', f.REX],
  ])('is refused to %s, and writes nothing', async (_role, userId) => {
    const client = await harness.connectAs(userId, { scopes: WRITE });

    const answer = await propose(client, { testCases: TWO_CASES });

    expect(answer.error).toMatch(/not allowed/i);
    expect(storedVersions().map((v) => v.status)).toEqual(['ACTIVE']);
  });

  it('is refused to a super admin connected to a client company, and writes nothing', async () => {
    const client = await harness.connectAs(f.ALICE, {
      group: f.CLIENT_GROUP,
      scopes: WRITE,
    });

    const answer = await propose(client, { testCases: TWO_CASES });

    expect(answer.error).toMatch(/not allowed/i);
    expect(storedVersions().map((v) => v.status)).toEqual(['ACTIVE']);
  });

  it('is refused to a super admin without the skills:write scope, and writes nothing', async () => {
    const client = await harness.connectAs(f.ALICE, {
      group: f.PLATFORM_GROUP,
    });

    await expect(propose(client, { testCases: TWO_CASES })).rejects.toThrow(
      /Tool propose_skill_change not found/
    );
    expect(storedVersions().map((v) => v.status)).toEqual(['ACTIVE']);
  });

  it('gives the guard the cases it wrote to replay', async () => {
    const guard = require('../../../packages/server/ai-skill/services/publication-guard.js');
    await propose(await asAuthor(), { testCases: TWO_CASES });

    const plan = await guard.planReplay({
      kind: 'skill',
      id: SPELLING,
      version: { major: 1, minor: 1 },
      manifests: [],
    });

    expect(plan.missing).toEqual([]);
    expect(plan.runs[0].cases.map(({ name }) => name)).toEqual([
      'today’s call',
      'with a context',
    ]);
  });

  it('says in its description what the cases are for', async () => {
    const { tools } = await (await asAuthor()).listTools();
    const tool = tools.find(({ name }) => name === 'propose_skill_change');

    expect(tool.description).toMatch(/publication guard replays/i);
    expect(tool.description).toMatch(/production sends today/i);
    expect(tool.inputSchema.properties.testCases).toBeDefined();
  });

  it('says which fields of a case are required, and what its input is', async () => {
    const { tools } = await (await asAuthor()).listTools();
    const tool = tools.find(({ name }) => name === 'propose_skill_change');
    const { properties } = tool.inputSchema.properties.testCases.items;

    expect(properties.name.description).toMatch(/^Required\./);
    expect(properties.input.description).toMatch(/^Required\. An object/);
    expect(properties.expectedOutput.description).toMatch(
      /an object .* or a text/
    );
  });

  it('is asked by the usage skill before publishing a feature skill', async () => {
    const { text } = await call(await asAuthor(), 'fetch', {
      id: 'skill:using-lepatron',
    });

    expect(text).toMatch(
      /Before publishing a feature skill, check it has test cases/
    );
    expect(text).toMatch(/`testCases`/);
  });
});
