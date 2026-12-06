'use strict';

// A feature skill's test cases, as an assistant writes them on a draft with
// propose_skill_change: the whole list, which the publication guard replays
// before and after (ADR 0019). A case citing what this instance's input
// schema does not accept is written all the same, and told: it may come
// before the code that declares it, as the input template may.

const createError = require('http-errors');
const { z } = require('zod');
const skillService = require('../ai-skill/services/skill.service.js');
const { TEST_CASE } = require('../ai-skill/services/test-cases.js');
const { getSchema } = require('../ai-skill/schemas/index.js');
const {
  findActiveVersion,
  openDraftOf,
} = require('../ai-skill/services/version-helpers.js');
const { SkillNatures } = require('../ai-skill/constant/skill-constants.js');

const MAX_TEST_CASES = 50;
// A case's input, as JSON: as long as any text an assistant writes.
const MAX_INPUT_LENGTH = 50000;
const MAX_CASE_TEXT = 200;
const MAX_NOTES_LENGTH = 2000;

const jsonLength = (value) => JSON.stringify(value ?? null).length;
const BOUNDED_JSON = z
  .unknown()
  .refine((value) => jsonLength(value) <= MAX_INPUT_LENGTH, {
    message: `At most ${MAX_INPUT_LENGTH} characters, as JSON`,
  });

// Each field bounded, and a case incomplete answered by `assertComplete`,
// which names it: the SDK's own refusal would not. The descriptions say what
// the schema leaves open, so an assistant need not learn it from a refusal.
const CASE = z.object({
  name: z
    .string()
    .max(MAX_CASE_TEXT)
    .optional()
    .describe('Required. What it checks.'),
  input: BOUNDED_JSON.optional().describe(
    'Required. An object: the input the feature sends, with the fields its input schema declares (fetch the skill to read them), without the expertises: the guard adds those the feature loads.'
  ),
  expectedOutput: BOUNDED_JSON.optional().describe(
    'What a good output looks like, for the person who compares: an object shaped as the feature’s output, or a text describing it.'
  ),
  notes: z
    .string()
    .max(MAX_NOTES_LENGTH)
    .optional()
    .describe('What the person who compares should look at.'),
});
const testCases = z
  .array(CASE)
  .max(MAX_TEST_CASES)
  .optional()
  .describe(
    `A feature skill: the whole list of the draft's test cases, ${MAX_TEST_CASES} at most, replacing the earlier ones; an empty list erases them. Left out: unchanged.`
  );

// What propose_skill_change says of them.
const TEST_CASES_NOTICE =
  'The publication guard replays a feature skill’s test cases before and after, the only check that a new version does not break the feature calling it: give at least one in the shape of the call production sends today, so the old call is checked to still work. testCases alone is a change of its own.';

const TASK_REFUSED =
  'A task skill has no test case: no feature calls it. Give testCases to a feature skill only.';

// The first incomplete case, named, so the assistant knows which to fix.
function assertComplete(cases) {
  cases.forEach((testCase, index) => {
    const parsed = TEST_CASE.safeParse(testCase);
    if (parsed.success) return;
    const [field] = parsed.error.issues[0].path;
    const named = testCase.name ? ` ("${testCase.name}")` : '';
    throw createError(
      400,
      `Test case ${
        index + 1
      }${named} is incomplete: its ${field} is missing. Nothing was written.`
    );
  });
}

/**
 * The version the cases would be written on, checked before anything is:
 * complete cases, on a feature skill.
 *
 * @returns {Promise<string|undefined>} the input schema the version names
 */
async function assertWritableCases(skillId, cases) {
  if (cases === undefined) return undefined;
  assertComplete(cases);
  const doc = await skillService.getSkill(skillId);
  const version = openDraftOf(doc) || findActiveVersion(doc);
  if (version && version.nature === SkillNatures.TASK) {
    throw createError(400, TASK_REFUSED);
  }
  return version && version.inputSchemaId;
}

// What the schema refuses of a case's input, the expertises left out: the
// guard injects them.
function refusalOf(testCase, schema) {
  const { expertise: _injected, ...input } = testCase.input || {};
  const parsed = schema.safeParse(input);
  if (parsed.success) return null;
  const unknown = parsed.error.issues
    .filter((issue) => issue.code === z.ZodIssueCode.unrecognized_keys)
    .flatMap((issue) => issue.keys);
  if (unknown.length) {
    const fields = unknown.map((key) => `\`${key}\``).join(', ');
    const verb = unknown.length > 1 ? 'are' : 'is';
    return `${fields} ${verb} not declared by this instance's input schema: the guard will answer INPUT_INVALID until the code that declares it is deployed.`;
  }
  const said = parsed.error.issues
    .map((issue) => `${issue.path.join('.') || 'input'}: ${issue.message}`)
    .join('; ');
  return `its input does not fit this instance's input schema (${said}): the guard will answer INPUT_INVALID.`;
}

/**
 * What the response tells of the cases written: how many, and those this
 * instance's input schema does not accept. Never a refusal.
 *
 * @returns {string[]}
 */
function caseLines(cases, schemaId) {
  if (cases === undefined) return [];
  const count = `${cases.length} test case${cases.length === 1 ? '' : 's'}`;
  const schema = schemaId && getSchema(schemaId);
  const warnings = schema
    ? cases
        .map((testCase) => [testCase.name, refusalOf(testCase, schema)])
        .filter(([, refusal]) => refusal)
        .map(([name, refusal]) => `Case "${name}": ${refusal}`)
    : [];
  return [
    `The draft has ${count} now, which the publication guard replays.`,
    ...warnings,
  ];
}

module.exports = {
  testCases,
  assertWritableCases,
  caseLines,
  TEST_CASES_NOTICE,
};
