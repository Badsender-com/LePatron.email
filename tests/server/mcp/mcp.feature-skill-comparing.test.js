/**
 * @jest-environment ./tests/helpers/node-globals-environment.js
 */
'use strict';

// compare_versions compares a feature skill, and a draft with the active
// version, for whoever manages the platform (ADR 0037, epic #1805). For a
// feature skill the comparison covers its skill contract beside the sections
// of its prompt and body.

const { z } = require('zod');
const harness = require('../../helpers/mcp-harness');
const f = require('../../helpers/mcp-fixtures');
const s = require('../../helpers/mcp-catalog-changes-seed');
const h = require('../../helpers/mcp-version-history-seed');
const k = require('../../helpers/mcp-feature-skill-seed');
const {
  schemaFieldDifference,
} = require('../../../packages/server/mcp/mcp-contract-difference.js');

const SEED = {
  ...k.SEED,
  expertises: [...k.SEED.expertises, h.PROSPECT_EXPERTISE],
};

const call = async (client, name, args) =>
  harness.answerOf(await client.callTool({ name, arguments: args }));
const compare = (client, id, from, to, kind = 'skill') =>
  call(client, 'compare_versions', { kind, id, from, to });
const asConsultant = () =>
  harness.connectAs(f.ALICE, { group: f.PLATFORM_GROUP });
const asConsultantOfClient = () =>
  harness.connectAs(f.ALICE, { group: f.CLIENT_GROUP });
const sectionOf = (answer, title) =>
  answer.sections.find((section) => section.title === title);

describe('comparing a feature skill', () => {
  beforeEach(() => harness.seed(SEED));
  afterEach(() => harness.disconnect());

  describe('compare_versions compares a feature skill, and a draft with the active version', () => {
    it('compares two published versions of a feature skill, by section', async () => {
      const answer = await compare(
        await asConsultant(),
        k.SUBJECT_LINES,
        '1.0',
        '1.1'
      );

      expect(answer).toMatchObject({
        kind: 'skill',
        id: k.SUBJECT_LINES,
        from: { version: '1.0' },
        to: { version: '1.1' },
      });
      expect(sectionOf(answer, 'Length')).toEqual({
        title: 'Length',
        change: 'changed',
        gained: ['Under 45 characters.'],
        lost: ['Under 60 characters.'],
      });
    });

    it('compares the draft with the active version, and names the draft’s number', async () => {
      const answer = await compare(
        await asConsultant(),
        k.SUBJECT_LINES,
        'active',
        'draft'
      );

      expect(answer.from).toMatchObject({ version: '1.1' });
      expect(answer.to).toMatchObject({ version: '1.2', draft: true });
      expect(sectionOf(answer, 'Tone')).toMatchObject({
        change: 'added',
        gained: ['One promise.'],
      });
    });

    it('compares an expertise’s draft with its active version the same way', async () => {
      const answer = await compare(
        await asConsultant(),
        h.PROSPECT,
        'active',
        'draft',
        'expertise'
      );

      expect(answer.from).toMatchObject({ version: '2.1' });
      expect(answer.to).toMatchObject({ version: '3.0', draft: true });
      expect(sectionOf(answer, 'Length')).toMatchObject({
        gained: ['A draft.'],
        lost: ['Under 45 characters.'],
      });
    });

    it('takes the draft as the newer side only', async () => {
      const answer = await compare(
        await asConsultant(),
        k.SUBJECT_LINES,
        'draft',
        'active'
      );

      expect(answer.error).toMatch(/draft/);
    });

    it('refuses an item never published, saying it has no active version', async () => {
      const answer = await compare(
        await asConsultant(),
        k.SKETCH,
        'active',
        'draft'
      );

      expect(answer.error).toMatch(/no active version/i);
    });

    it('keeps an item the connected company does not see not found', async () => {
      const answer = await compare(
        await asConsultantOfClient(),
        k.INTERNAL_CHECK,
        'active',
        'draft'
      );

      expect(answer.error).toMatch(/not found/i);
    });
  });

  describe('the comparison of a feature skill covers its contract', () => {
    it('gives the template lines, the model parameters and the test cases a published version changed', async () => {
      const { contract } = await compare(
        await asConsultant(),
        k.SUBJECT_LINES,
        '1.0',
        '1.1'
      );

      expect(contract.inputTemplate).toEqual({
        gained: ['Context: {{context}}'],
        lost: [],
      });
      expect(contract.modelHints).toEqual(
        expect.arrayContaining([
          { name: 'temperature', from: 0.7, to: 0.4 },
          { name: 'maxTokens', from: 200, to: 300 },
          { name: 'topP', from: null, to: 0.9 },
        ])
      );
      expect(contract.testCases).toMatchObject({
        added: ['with context', 'long brief'],
        removed: [],
        changed: ['short brief'],
      });
      expect(contract).not.toHaveProperty('inputSchema');
    });

    it('says the draft’s schema is not declared by this instance, and flags test cases of the same name', async () => {
      const { contract } = await compare(
        await asConsultant(),
        k.SUBJECT_LINES,
        'active',
        'draft'
      );

      expect(contract.inputSchema).toMatchObject({
        from: 'genericTextInput',
        to: k.UNDECLARED_SCHEMA,
        toDeclared: false,
      });
      expect(contract.inputTemplate.gained).toEqual(['Tone: {{tone}}']);
      expect(contract.testCases).toMatchObject({
        added: ['with context'],
        removed: ['long brief'],
        duplicateNames: ['with context'],
      });
    });

    it('gives a change of nature', async () => {
      harness.seed({
        ...SEED,
        skills: [
          ...SEED.skills,
          s.skill(
            'redaction.turned-task',
            'Turned task',
            [
              s.version('1.0', 'ARCHIVED', {
                nature: 'feature',
                body: '',
                skillBody: '## Steps\n\nOne.',
                activatedAt: new Date('2026-10-01T08:00:00Z'),
              }),
              s.version('1.1', 'ACTIVE', {
                body: '## Steps\n\nOne.',
                activatedAt: new Date('2026-11-01T08:00:00Z'),
              }),
            ],
            { servedToAssistants: false }
          ),
        ],
      });

      const { contract } = await compare(
        await asConsultant(),
        'redaction.turned-task',
        '1.0',
        '1.1'
      );

      expect(contract.nature).toEqual({ from: 'feature', to: 'task' });
    });

    it('gives the fields a schema gained or lost, those turned required or optional, and those of another type', () => {
      const from = z.object({
        prompt: z.string(),
        context: z.string().optional(),
        audience: z.string(),
        count: z.string(),
      });
      const to = z.object({
        prompt: z.string(),
        context: z.string(),
        tone: z.string().optional(),
        count: z.number(),
        expertise: z.array(z.string()).optional(),
      });

      expect(schemaFieldDifference(from, to)).toEqual({
        gained: [{ name: 'tone', required: false }],
        lost: [{ name: 'audience', required: true }],
        nowRequired: ['context'],
        nowOptional: [],
        retyped: [{ name: 'count', from: 'string', to: 'number' }],
      });
    });

    it('refuses to compare the active version with itself, named as active', async () => {
      const answer = await compare(
        await asConsultant(),
        k.SUBJECT_LINES,
        '1.1',
        'active'
      );

      expect(answer.error).toMatch(/from must be an earlier version than to/);
      expect(answer.error).toMatch(/Code: NOT_FORWARD\.$/);
    });

    it('compares a previous version with the active one, named as active', async () => {
      const answer = await compare(
        await asConsultant(),
        k.SUBJECT_LINES,
        '1.0',
        'active'
      );

      expect(answer.to).toMatchObject({ version: '1.1' });
    });
  });
});
