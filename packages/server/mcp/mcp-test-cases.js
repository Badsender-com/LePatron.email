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
const { testCaseDifference } = require('./mcp-contract-difference.js');

const MAX_TEST_CASES = 50;
// A case's input, as JSON: as long as any text an assistant writes.
const MAX_INPUT_LENGTH = 50000;
const MAX_CASE_TEXT = 200;
const MAX_NOTES_LENGTH = 2000;
// The whole list, as JSON. Each case's bounds stay below it, but fifty cases
// at their bounds would not: a call to /mcp carries 1 MB at most (index.js),
// and a version lives inside its skill's document, whose every new version
// copies the cases of the one it starts from. The list stays a small part of
// both.
const MAX_TEST_CASES_BYTES = 256 * 1024;
const MAX_LIST_KB = MAX_TEST_CASES_BYTES / 1024;
// The fields an undeclared-field note names, at most.
const MAX_NAMED_FIELDS = 10;

const jsonLength = (value) => JSON.stringify(value ?? null).length;
const boundedJson = (schema) =>
  schema.refine((value) => jsonLength(value) <= MAX_INPUT_LENGTH, {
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
  input: boundedJson(
    z.record(z.string(), z.unknown(), {
      error:
        "A test case's input is an object of named fields, never a text or a list",
    })
  )
    .optional()
    .describe(
      'Required. An object: the input the feature sends, with the fields its input schema declares (fetch the skill to read them), without the expertises: the guard adds those the feature loads.'
    ),
  expectedOutput: boundedJson(z.unknown())
    .optional()
    .describe(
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
    `A feature skill: the whole list of the draft's test cases, ${MAX_TEST_CASES} at most and ${MAX_LIST_KB} KB at most as JSON, replacing the earlier ones; an empty list erases them. Left out: unchanged.`
  );

// What propose_skill_change says of them.
const TEST_CASES_NOTICE =
  'The publication guard replays a feature skill’s test cases before and after, the only check that a new version does not break the feature calling it: give at least one in the shape of the call production sends today, so the old call is checked to still work. testCases alone is a change of its own.';

const TASK_REFUSED =
  'A task skill has no test case: no feature calls it. Give testCases to a feature skill only.';

// The whole list within its bound, said with what to do about it.
function assertWithinBound(cases) {
  const bytes = Buffer.byteLength(JSON.stringify(cases));
  if (bytes <= MAX_TEST_CASES_BYTES) return;
  throw createError(
    400,
    `The test cases weigh ${Math.ceil(
      bytes / 1024
    )} KB as JSON, over the ${MAX_LIST_KB} KB a draft takes: shorten their inputs and expected outputs, or keep fewer cases. Nothing was written.`
  );
}

// The first incomplete case, named, so the assistant knows which to fix.
function assertComplete(cases) {
  cases.forEach((testCase, index) => {
    const parsed = TEST_CASE.safeParse(testCase);
    if (parsed.success) return;
    const [issue] = parsed.error.issues;
    const [field] = issue.path;
    const named = testCase.name ? ` ("${testCase.name}")` : '';
    const fault =
      issue.params?.reason === 'wrong_type'
        ? `its ${field} is not an object of named fields`
        : `its ${field} is missing`;
    throw createError(
      400,
      `Test case ${
        index + 1
      }${named} is incomplete: ${fault}. Nothing was written.`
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
  assertWithinBound(cases);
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
    const named = unknown.slice(0, MAX_NAMED_FIELDS);
    const others = unknown.length - named.length;
    const fields = [
      named.map((key) => `\`${key}\``).join(', '),
      others ? ` and ${others} more` : '',
    ].join('');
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
  const said = `The draft has ${count} now, which the publication guard replays.`;
  if (!cases.length) return [said];
  const schema = schemaId && getSchema(schemaId);
  if (!schema) return [said, uncheckedLine(schemaId)];
  const warnings = cases
    .map((testCase) => [testCase.name, refusalOf(testCase, schema)])
    .filter(([, refusal]) => refusal)
    .map(([name, refusal]) => `Case "${name}": ${refusal}`);
  return [said, ...warnings];
}

// A schema this instance's code does not declare may come with a deployment
// still ahead: the cases are written all the same, unchecked, and told so.
function uncheckedLine(schemaId) {
  const which = schemaId
    ? `this instance's code does not declare \`${schemaId}\`, the input schema the skill names`
    : 'the skill names no input schema';
  return `The cases were not checked against the input schema: ${which}. The guard checks them when it replays them.`;
}

/**
 * The draft's test cases against the active version's, as compare_versions
 * reports them: added, removed and changed, by name. The diff of lines does
 * not show them, and a proposal may write nothing else.
 *
 * @param {Object|null} before the active version, none when nothing is
 *   published
 * @param {Object} after the draft
 * @returns {string} a `@@ testCases` section, empty when they do not change
 */
function testCasesDiff(before, after) {
  const difference = testCaseDifference(
    (before && before.testCases) || [],
    after.testCases || []
  );
  if (!difference) return '';
  const { added, removed, changed } = difference;
  const lines = [
    ...added.map((name) => `+ added: "${name}"`),
    ...removed.map((name) => `- removed: "${name}"`),
    ...changed.map((name) => `~ changed: "${name}"`),
  ];
  return lines.length ? ['@@ testCases', ...lines].join('\n') : '';
}

module.exports = {
  testCasesDiff,
  testCases,
  MAX_TEST_CASES_BYTES,
  assertWritableCases,
  caseLines,
  TEST_CASES_NOTICE,
};
