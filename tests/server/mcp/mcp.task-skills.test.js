/**
 * @jest-environment ./tests/helpers/node-globals-environment.js
 */
'use strict';

// Task skills (ADR 0013): a procedure written for an assistant, with the
// expertises it consumes in order, and no template, schema or contract. Through
// MCP it is a prompt the user picks, a resource the assistant reads and a
// result of find_skills, so the assistant can pick it itself. A feature skill
// is served only when marked so, with its template's placeholders as
// arguments, and never its JSON output contract.

const harness = require('../../helpers/mcp-harness');
const f = require('../../helpers/mcp-fixtures');
// The stand-ins the harness put in place of the models.
const models = require('../../../packages/server/common/models.common.js');
const {
  buildOutputContract,
} = require('../../../packages/server/ai-skill/schemas/output-contract.js');
const {
  LANGUAGE_RULE,
  RETEX_RULE,
} = require('../../../packages/server/mcp/mcp-guidance.js');
const { ATTACHED } = require('../../../packages/server/mcp/mcp-skill-text.js');

const REPORT = 'qc.read-sending-report';
const TASK_SKILL = {
  _id: '507f1f77bcf86cd799439911',
  skillId: REPORT,
  title: 'Read a sending report',
  description: 'Reads a report the user provides and lists what stands out.',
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
      procedure:
        '## Steps\n\n1. Describe the report before reading it.\n2. Never guess a missing value.',
      consumedExpertiseIds: [
        'deliverability.spam-words',
        'redaction.subject-line',
      ],
    },
  ],
};
const unmarkedFeature = {
  ...f.SKILLS[0],
  _id: '507f1f77bcf86cd799439912',
  skillId: 'redaction.correction',
  title: 'Correct the spelling',
  servedToAssistants: false,
};
const markedWithoutSchema = {
  ...f.SKILLS[0],
  _id: '507f1f77bcf86cd799439913',
  skillId: 'redaction.objet',
  title: 'Write the subject line',
  servedToAssistants: true,
  versions: [
    {
      ...f.SKILLS[0].versions[0],
      inputSchemaId: 'subjectDraftInput', // not in the code's registry
      inputTemplate:
        '<expertise>{{input.expertise}}</expertise>\n<type>{{input.emailType}}</type>\n<content>{{input.content}}</content>\n<brief>{{input.brief}}</brief>\n<brand>{{input.brand.name}}</brand>\n<tone>{{input.toString}}</tone>',
    },
  ],
};

// The nature is the active version's: a task draft over an unmarked feature
// skill serves nothing yet; a task version published over a feature one
// serves the task.
const taskDraftOverFeature = {
  ...unmarkedFeature,
  _id: '507f1f77bcf86cd799439914',
  skillId: 'qc.task-in-draft',
  title: 'A procedure still in draft',
  versions: [
    ...unmarkedFeature.versions,
    { ...TASK_SKILL.versions[0], versionMinor: 3, status: 'DRAFT' },
  ],
};
const taskOverFeature = {
  ...unmarkedFeature,
  _id: '507f1f77bcf86cd799439915',
  skillId: 'qc.task-now',
  title: 'A procedure now published',
  activeVersion: { major: 2, minor: 0 },
  versions: [
    { ...unmarkedFeature.versions[0], status: 'ARCHIVED' },
    { ...TASK_SKILL.versions[0], versionMajor: 2 },
  ],
};

describe('task skills', () => {
  let client;

  beforeEach(async () => {
    harness.seed({
      ...f.SEED,
      skills: [
        ...f.SKILLS,
        TASK_SKILL,
        unmarkedFeature,
        markedWithoutSchema,
        taskDraftOverFeature,
        taskOverFeature,
      ],
    });
    client = await harness.connectAs(f.FRANK);
  });
  afterEach(() => harness.disconnect());

  const promptNamed = async (name) =>
    (await client.listPrompts()).prompts.find((p) => p.name === name);
  const findSkills = async (query) =>
    harness.answerOf(
      await client.callTool({ name: 'find_skills', arguments: { query } })
    );

  describe('a task skill', () => {
    it('is a prompt with no required argument', async () => {
      const prompt = await promptNamed(REPORT);

      expect(prompt.title).toBe('Read a sending report');
      expect((prompt.arguments || []).filter((a) => a.required)).toEqual([]);
    });

    it('gives its procedure, then the expertises it consumes, in its order', async () => {
      const { messages } = await client.getPrompt({ name: REPORT });
      const [procedure, ...expertises] = messages.map((m) => m.content);

      expect(procedure.text).toContain('Never guess a missing value.');
      expect(expertises.map((content) => content.resource.uri)).toEqual([
        'lepatron://expertises/deliverability.spam-words',
        'lepatron://expertises/redaction.subject-line',
      ]);
      expect(expertises[1].resource.text).toContain(
        'Keep the subject under 50 characters.'
      );
    });

    // ADR 0034: the prompt, the resource and the installed skill say the same.
    it('frames its prompt as its resource, the expertises still attached', async () => {
      const { messages } = await client.getPrompt({ name: REPORT });
      const [framed, ...attached] = messages.map((m) => m.content);

      expect(framed.text.split('\n')[0]).toBe('# Read a sending report');
      expect(framed.text).toContain(LANGUAGE_RULE);
      expect(framed.text).toContain(`Skill \`${REPORT}\`. Version 1.0`);
      expect(framed.text).toContain('Never guess a missing value.');
      expect(framed.text).toContain(ATTACHED);
      expect(framed.text.trim().endsWith(RETEX_RULE)).toBe(true);
      expect(attached.map((content) => content.type)).toEqual([
        'resource',
        'resource',
      ]);
    });

    it('says in its prompt what its resource says, but that the expertises are attached', async () => {
      const { messages } = await client.getPrompt({ name: REPORT });
      const { contents } = await client.readResource({
        uri: `lepatron://skills/${REPORT}`,
      });
      // Where each expertise is found, whatever the address.
      const unlinked = (text) =>
        text.replace(/^- \S*?([\w-]+\.[\w-]+)(\.md)?$/gm, '- $1');

      expect(
        unlinked(messages[0].content.text.replace(`${ATTACHED}\n\n`, ''))
      ).toBe(unlinked(contents[0].text));
      expect(messages[0].content.text).toContain(
        `${ATTACHED}\n\n- lepatron://expertises/deliverability.spam-words\n- lepatron://expertises/redaction.subject-line`
      );
    });

    it('reads the expertises it consumes in one query, whatever their number', async () => {
      const reads = jest.spyOn(models.Expertises, 'aggregate');

      await client.getPrompt({ name: REPORT });
      await client.readResource({ uri: `lepatron://skills/${REPORT}` });

      expect(reads).toHaveBeenCalledTimes(2);
      reads.mockRestore();
    });

    it('is a resource an assistant reads', async () => {
      const { contents } = await client.readResource({
        uri: `lepatron://skills/${REPORT}`,
      });

      expect(contents[0].mimeType).toBe('text/markdown');
      expect(contents[0].text).toContain(
        'Describe the report before reading it.'
      );
      expect(contents[0].text).toContain(
        'lepatron://expertises/deliverability.spam-words'
      );
    });

    // A procedure that opens on its own title reads it once.
    it('tells its title once, when the procedure opens on it', async () => {
      harness.seed({
        ...f.SEED,
        skills: [
          {
            ...TASK_SKILL,
            versions: [
              {
                ...TASK_SKILL.versions[0],
                procedure: `# Read a sending report\n\n${TASK_SKILL.versions[0].procedure}`,
              },
            ],
          },
        ],
      });

      const { contents } = await (
        await harness.connectAs(f.FRANK)
      ).readResource({ uri: `lepatron://skills/${REPORT}` });

      expect(
        contents[0].text.match(/^# Read a sending report$/gm)
      ).toHaveLength(1);
      expect(contents[0].text).toContain('## Steps');
    });

    it('is found by intent, from its title or its description', async () => {
      const byTitle = await findSkills('sending report');
      const byDescription = await findSkills('what stands out');

      expect(byTitle.skills).toEqual([
        expect.objectContaining({
          skillId: REPORT,
          uri: `lepatron://skills/${REPORT}`,
        }),
      ]);
      expect(byDescription.skills.map((s) => s.skillId)).toEqual([REPORT]);
    });
  });

  describe('the nature', () => {
    it("is the active version's, not a draft's", async () => {
      expect(await promptNamed('qc.task-in-draft')).toBeUndefined();
      expect(await promptNamed('qc.task-now')).toBeDefined();
    });

    it('is what find_skills tells of a skill', async () => {
      const { skills } = await findSkills('procedure');

      expect(skills).toEqual([
        expect.objectContaining({ skillId: 'qc.task-now', nature: 'task' }),
      ]);
    });
  });

  describe('a feature skill', () => {
    it('is neither offered, read nor found unless it is marked', async () => {
      expect(await promptNamed('redaction.correction')).toBeUndefined();
      await expect(
        client.readResource({ uri: 'lepatron://skills/redaction.correction' })
      ).rejects.toThrow(/not found/i);
      expect(
        (await findSkills('spelling')).skills.map((skill) => skill.skillId)
      ).not.toContain('redaction.correction');
    });

    it('takes the placeholders of its template as arguments, the expertise excepted', async () => {
      const prompt = await promptNamed('redaction.objet');

      expect(prompt.arguments.map((a) => a.name).sort()).toEqual([
        'brand.name',
        'brief',
        'content',
        'emailType',
        'toString',
      ]);
    });

    // An argument is a string: a dotted placeholder is one by its whole path.
    it('fills a dotted placeholder from the argument of that path', async () => {
      const { messages } = await client.getPrompt({
        name: 'redaction.objet',
        arguments: { 'brand.name': 'Acme', '__proto__.polluted': 'yes' },
      });

      expect(messages.map((m) => m.content.text).join('\n')).toContain(
        '<brand>Acme</brand>'
      );
      expect({}.polluted).toBeUndefined();
    });

    // Every object has a `toString`: an argument the client did not send is
    // not read from what the arguments inherit.
    it('leaves empty a placeholder the client did not send, whatever its name', async () => {
      const { messages } = await client.getPrompt({
        name: 'redaction.objet',
        arguments: { content: 'A new collection' },
      });

      expect(messages.map((m) => m.content.text).join('\n')).toContain(
        '<tone></tone>'
      );
    });

    // The app's feature composes the expertise; an assistant has none to.
    it('tells the assistant to find the expertises it applies', async () => {
      const { messages } = await client.getPrompt({
        name: 'redaction.objet',
        arguments: { content: 'A new collection' },
      });
      const { contents } = await client.readResource({
        uri: 'lepatron://skills/redaction.objet',
      });

      expect(messages.map((m) => m.content.text).join('\n')).toMatch(
        /find_applicable_expertises/
      );
      expect(contents[0].text).toMatch(/find_applicable_expertises/);
    });

    it('never sends its JSON output contract', async () => {
      const { messages } = await client.getPrompt({
        name: 'redaction.subject-ideas',
        arguments: { prompt: 'Black Friday teaser' },
      });
      const text = messages.map((m) => m.content.text).join('\n');

      expect(text).not.toContain(buildOutputContract('genericTextOutput'));
    });
  });
});
