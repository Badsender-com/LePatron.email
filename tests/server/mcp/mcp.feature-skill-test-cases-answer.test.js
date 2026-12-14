/**
 * @jest-environment ./tests/helpers/node-globals-environment.js
 */
'use strict';

// What propose_skill_change answers of the test cases it writes: their
// difference with the active version, by name as compare_versions reports
// them, the bounds a list is refused by, and what the notes say of the
// instance's input schema.

const harness = require('../../helpers/mcp-harness');
const f = require('../../helpers/mcp-fixtures');
const k = require('../../helpers/mcp-feature-skill-seed');
const {
  MAX_TEST_CASES_BYTES,
} = require('../../../packages/server/mcp/mcp-test-cases.js');

const WRITE = ['mcp:read', 'skills:write'];
const SPELLING = k.SPELLING; // 1.0 active, "a missing accent", genericTextInput

const ACCENT = { name: 'a missing accent', input: { prompt: 'a tous' } };

const asAuthor = () =>
  harness.connectAs(f.ALICE, { group: f.PLATFORM_GROUP, scopes: WRITE });
const call = async (client, name, args) => {
  const result = await client.callTool({ name, arguments: args });
  const answer = harness.answerOf(result);
  if (result.isError) return answer;
  return { ...answer, text: result.content.map((p) => p.text).join('\n') };
};
const propose = async (args) =>
  call(await asAuthor(), 'propose_skill_change', {
    skillId: SPELLING,
    changelog: 'Ajoute des cas de test',
    ...args,
  });
const storedVersions = (skillId = SPELLING) =>
  harness.stored('skills').find((s) => s.skillId === skillId).versions;

describe('the test cases propose_skill_change answers', () => {
  beforeEach(() => harness.seed(k.SEED));
  afterEach(() => harness.disconnect());

  describe('their difference with the active version', () => {
    it('shows the cases added, removed and changed by name, given alone', async () => {
      const answer = await propose({
        testCases: [
          { ...ACCENT, notes: 'Look at the accent.' },
          { name: 'a capital', input: { prompt: 'paris' } },
        ],
      });

      expect(answer.text).not.toMatch(/does not differ/);
      expect(answer.message).toMatch(
        /@@ testCases\n\+ added: "a capital"\n~ changed: "a missing accent"/
      );
      expect(answer.text).toMatch(/@@ testCases/);
    });

    it('shows the cases an empty list removes', async () => {
      const answer = await propose({ testCases: [] });

      expect(answer.message).not.toMatch(/does not differ/);
      expect(answer.message).toMatch(
        /@@ testCases\n- removed: "a missing accent"/
      );
      expect(answer.notes).toEqual([
        'The draft has 0 test cases now, which the publication guard replays.',
      ]);
    });

    it('says nothing of cases left as they are', async () => {
      const answer = await propose({ testCases: [ACCENT] });

      expect(answer.message).not.toMatch(/@@ testCases/);
      expect(answer.message).toMatch(/does not differ/);
    });
  });

  describe('the bounds', () => {
    it.each([
      ['a text', 'Bonjour a tous'],
      ['a list', [{ prompt: 'Bonjour a tous' }]],
    ])(
      'refuses an input that is %s, naming the object it must be, and writes nothing',
      async (_what, input) => {
        const answer = await propose({
          testCases: [ACCENT, { name: 'not an object', input }],
        });

        expect(answer.error).toMatch(/input is an object of named fields/);
        expect(storedVersions().map((v) => v.status)).toEqual(['ACTIVE']);
      }
    );

    it('refuses a list heavier than its bound, saying what to do, and writes nothing', async () => {
      const prompt = 'x'.repeat(40000);
      const count = Math.ceil(MAX_TEST_CASES_BYTES / prompt.length) + 1;
      const heavy = Array.from({ length: count }, (_, n) => ({
        name: `case ${n}`,
        input: { prompt },
      }));

      const answer = await propose({ testCases: heavy });

      expect(answer.error).toMatch(
        /over the 256 KB a draft takes: shorten their inputs and expected outputs, or keep fewer cases\. Nothing was written\./
      );
      expect(storedVersions().map((v) => v.status)).toEqual(['ACTIVE']);
    });

    it('says its bound in the description', async () => {
      const { tools } = await (await asAuthor()).listTools();
      const tool = tools.find(({ name }) => name === 'propose_skill_change');

      expect(tool.inputSchema.properties.testCases.description).toMatch(
        /256 KB at most as JSON/
      );
      expect(
        tool.inputSchema.properties.testCases.items.properties.input.type
      ).toBe('object');
    });
  });

  describe('the notes on the input schema', () => {
    it('names ten undeclared fields at most, then how many more', async () => {
      const input = { prompt: 'Helo' };
      for (let n = 1; n <= 12; n += 1) input[`extra${n}`] = 'x';

      const answer = await propose({
        testCases: [{ name: 'many fields', input }],
      });

      const [warning] = answer.notes.filter((note) => /^Case/.test(note));
      expect(warning).toMatch(/`extra10` and 2 more are not declared/);
      expect(warning).not.toMatch(/extra11/);
    });

    it('says the cases were not checked when the instance does not declare the schema', async () => {
      const answer = await propose({
        skillId: k.SUBJECT_LINES,
        testCases: [{ name: 'with a tone', input: { prompt: 'a', tone: 'b' } }],
      });

      expect(answer.notes).toContain(
        `The cases were not checked against the input schema: this instance's code does not declare \`${k.UNDECLARED_SCHEMA}\`, the input schema the skill names. The guard checks them when it replays them.`
      );
      expect(answer.text).not.toMatch(/INPUT_INVALID/);
    });
  });
});
