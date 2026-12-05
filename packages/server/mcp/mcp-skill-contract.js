'use strict';

/**
 * A feature skill as whoever manages the platform reads it (ADR 0037): its
 * text framed as for any reader, opening on what it is for, then its skill
 * contract, what a change of code touches: the input template, the input
 * schema as this instance's code declares it, the output contract and the
 * model parameters of the call, its test cases, and the draft there is.
 *
 * The test cases carry the briefs their authors tried: the reading of
 * published skills never loads them (published.repository.js), and this one
 * reads them for whoever manages the platform alone.
 */

const { LePatronSkills } = require('../common/models.common.js');
const { describeSchema } = require('../ai-skill/schemas/describe-schema.js');
const {
  buildOutputJsonSchema,
} = require('../ai-skill/schemas/output-contract.js');
const {
  versionLabel,
  openDraftOf,
} = require('../ai-skill/services/version-helpers.js');
const {
  validateTemplateCoherence,
} = require('../ai-skill/services/template-coherence.js');
const { skillTextOf } = require('./mcp-skill-text.js');

const NEVER_RUN =
  'A feature skill: a LePatron feature calls it with the input template below and checks its output against the contract. Read it to change it, never run it yourself.';

const MODEL_HINTS = ['temperature', 'maxTokens', 'topP'];

const fenced = (text, lang = '') => [`\`\`\`${lang}`, text, '```'].join('\n');

// What one value of a test case may take of the text read: a longer one is
// cut, and says so.
const MAX_CASE_VALUE = 4000;

function caseValue(value) {
  const json = JSON.stringify(value, null, 2);
  if (json.length <= MAX_CASE_VALUE) return fenced(json, 'json');
  return `${fenced(
    json.slice(0, MAX_CASE_VALUE),
    'json'
  )}\n(cut at ${MAX_CASE_VALUE} characters of ${json.length})`;
}

function testCaseLines(testCases = []) {
  if (!testCases.length) return ['No test case.'];
  return testCases.flatMap(({ name, input, expectedOutput, notes }) => [
    `#### ${name}`,
    '',
    'Input:',
    caseValue(input),
    ...(expectedOutput === undefined
      ? []
      : ['', 'Expected output:', caseValue(expectedOutput)]),
    ...(notes ? ['', `Notes: ${notes}`] : []),
    '',
  ]);
}

// The fields the template cites that the schema does not declare: the
// publication refuses them (SKILL_TEMPLATE_UNKNOWN_FIELDS), the reading tells
// them first, by the same check.
function undeclaredLines(template, schemaId) {
  return validateTemplateCoherence(template, schemaId).unknownFields.map(
    (name) =>
      `\`${name}\` is cited by the template but not declared by this instance's code: publishing waits for the code that declares it.`
  );
}

function inputSchemaLines(schemaId, template) {
  if (!schemaId) return ['No input schema.'];
  const described = describeSchema(schemaId);
  if (!described) {
    return [`\`${schemaId}\`: not declared by this instance's code.`];
  }
  const fields = described.fields.map(
    ({ name, type, required, description }) =>
      `- ${name} (${type}, ${required ? 'required' : 'optional'})${
        description ? `: ${description}` : ''
      }`
  );
  return [
    `\`${schemaId}\`:`,
    ...fields,
    ...(described.hasExpertiseField
      ? ['- expertise (optional): the expertises the feature applies']
      : []),
    ...undeclaredLines(template, schemaId),
  ];
}

function outputContractLines(schemaId) {
  if (!schemaId) return ['No output contract.'];
  const jsonSchema = buildOutputJsonSchema(schemaId);
  if (!jsonSchema) {
    return [`\`${schemaId}\`: not declared by this instance's code.`];
  }
  return [`\`${schemaId}\`:`, fenced(JSON.stringify(jsonSchema, null, 2))];
}

function modelHintLines(hints = {}) {
  const lines = MODEL_HINTS.filter(
    (name) => hints[name] !== undefined && hints[name] !== null
  ).map((name) => `- ${name}: ${hints[name]}`);
  return lines.length ? lines : ['The defaults of the model.'];
}

// The open draft of a skill, by its number, and the test cases of the
// version read.
async function storedPartsOf(skillId, label) {
  const doc = await LePatronSkills.findOne(
    { skillId: String(skillId) },
    {
      activeVersion: 1,
      'versions.versionMajor': 1,
      'versions.versionMinor': 1,
      'versions.status': 1,
      'versions.testCases': 1,
    }
  ).lean();
  if (!doc) return { draft: null, testCases: [] };
  const draft = openDraftOf(doc);
  const read = doc.versions.find((v) => versionLabel(v) === label);
  return {
    draft: draft ? versionLabel(draft) : null,
    testCases: read?.testCases || [],
  };
}

// Which version was read, and the draft there is.
function readLine(label, isDraft, draft) {
  if (isDraft) {
    return `Draft ${label} read: not published; fetch without a version reads the active one.`;
  }
  return draft
    ? `Version ${label} read; draft ${draft} open: fetch it with version draft.`
    : `Version ${label} read; no draft open.`;
}

/**
 * @param {{ doc, version, draft }} found a feature skill at the version read
 * @returns {Promise<string>} its skill contract, in Markdown
 */
async function contractSection({ doc, version, draft: isDraft }) {
  const { draft, testCases } = await storedPartsOf(
    doc.skillId,
    versionLabel(version)
  );
  return [
    '## Skill contract',
    '',
    '### Input template',
    '',
    version.inputTemplate ? fenced(version.inputTemplate) : 'No template.',
    '',
    '### Input schema',
    '',
    ...inputSchemaLines(version.inputSchemaId, version.inputTemplate),
    '',
    '### Output contract',
    '',
    ...outputContractLines(version.outputSchemaId),
    '',
    '### Model parameters',
    '',
    ...modelHintLines(version.modelHints),
    '',
    '### Test cases',
    '',
    ...testCaseLines(testCases),
    readLine(versionLabel(version), isDraft, draft),
  ].join('\n');
}

/**
 * What whoever manages the platform reads of a feature skill: never run.
 *
 * @param {{ doc, version, draft }} found
 * @param {Object} group the connected company
 * @param {Object} reader as `readerOf` gives it
 * @returns {Promise<string>}
 */
async function contractTextOf(found, group, reader) {
  const text = await skillTextOf(found, group, false, {
    reader,
    managed: true,
  });
  return [NEVER_RUN, '', text, '', await contractSection(found)].join('\n');
}

module.exports = { contractTextOf, NEVER_RUN };
