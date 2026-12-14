'use strict';

/**
 * A feature skill as whoever manages the platform reads it (ADR 0037): its
 * text framed as for any reader, opening on what it is for, then its skill
 * contract, what a change of code touches: the features that call it, the
 * input template, the input schema as this instance's code declares it, the
 * output contract and the model parameters of the call, its test cases
 * (mcp-skill-test-cases.js), and the draft there is.
 */

const { describeSchema } = require('../ai-skill/schemas/describe-schema.js');
const {
  buildOutputJsonSchema,
} = require('../ai-skill/schemas/output-contract.js');
const { versionLabel } = require('../ai-skill/services/version-helpers.js');
const { featuresUsing } = require('../ai-skill/services/feature-use.js');
const {
  validateTemplateCoherence,
} = require('../ai-skill/services/template-coherence.js');
const { skillTextOf, PURPOSES } = require('./mcp-skill-text.js');
const { MODEL_HINTS } = require('./mcp-skill-catalog.js');
const { draftLabelOf } = require('./mcp-previous-versions.js');
const { testCaseLines, fenced } = require('./mcp-skill-test-cases.js');

const NEVER_RUN =
  'A feature skill: a LePatron feature calls it with the input template below and checks its output against the contract. Read it to change it, never run it yourself.';

// What publishing a version of a skill a feature calls does first (ADR 0019).
const REPLAYED =
  'Publishing a version of it replays its test cases first, each shown before and after: a failure warns, it does not block.';

// The features of this instance's code that call the skill (ADR 0019).
function calledByLines(doc) {
  const features = featuresUsing('skill', doc);
  if (!features.length) return ["No feature of this instance's code calls it."];
  return [
    ...features.map(
      ({ featureType, description }) => `- ${featureType}: ${description}`
    ),
    '',
    REPLAYED,
  ];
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
 * @param {Object} group the connected company
 * @returns {Promise<string>} its skill contract, in Markdown
 */
async function contractSection({ doc, version, draft: isDraft }, group) {
  const label = versionLabel(version);
  const [draft, testCases] = await Promise.all([
    draftLabelOf('skill', doc.skillId),
    testCaseLines(doc.skillId, label, version, group),
  ]);
  return [
    '## Skill contract',
    '',
    '### Called by',
    '',
    ...calledByLines(doc),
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
    ...testCases,
    readLine(label, isDraft, draft),
  ].join('\n');
}

/**
 * What whoever manages the platform reads of a feature skill, to change it:
 * never run. Chosen by `catalogTextOf` (mcp-catalog-text.js).
 *
 * @param {{ doc, version, draft, previous? }} found
 * @param {{ user: Object, group: Object }} identity
 * @param {Object} reader as `readerOf` gives it
 * @returns {Promise<string>}
 */
async function contractTextOf(found, identity, reader) {
  const text = await skillTextOf(found, identity.group, false, {
    reader,
    previous: Boolean(found.previous),
    purpose: PURPOSES.CHANGE,
  });
  return [
    NEVER_RUN,
    '',
    text,
    '',
    await contractSection(found, identity.group),
  ].join('\n');
}

module.exports = { contractTextOf, NEVER_RUN };
