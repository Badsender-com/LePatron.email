'use strict';

/**
 * A feature skill as whoever manages the platform reads it (ADR 0037): its
 * text framed as for any reader, opening on what it is for, then its skill
 * contract, what a change of code touches: the input template, the input
 * schema as this instance's code declares it, the output contract and the
 * model parameters of the call, and the draft there is.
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
const { skillTextOf } = require('./mcp-skill-text.js');

const NEVER_RUN =
  'A feature skill: a LePatron feature calls it with the input template below and checks its output against the contract. Read it to change it, never run it yourself.';

const MODEL_HINTS = ['temperature', 'maxTokens', 'topP'];

const fenced = (text) => ['```', text, '```'].join('\n');

function inputSchemaLines(schemaId) {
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

// The open draft of a skill, by its number, or null.
async function draftLabelOf(skillId) {
  const doc = await LePatronSkills.findOne(
    { skillId: String(skillId) },
    {
      activeVersion: 1,
      'versions.versionMajor': 1,
      'versions.versionMinor': 1,
      'versions.status': 1,
    }
  ).lean();
  const draft = doc && openDraftOf(doc);
  return draft ? versionLabel(draft) : null;
}

/**
 * @param {{ doc, version, draft }} found a feature skill at the version read
 * @returns {Promise<string>} its skill contract, in Markdown
 */
async function contractSection({ doc, version }) {
  const draft = await draftLabelOf(doc.skillId);
  return [
    '## Skill contract',
    '',
    '### Input template',
    '',
    version.inputTemplate ? fenced(version.inputTemplate) : 'No template.',
    '',
    '### Input schema',
    '',
    ...inputSchemaLines(version.inputSchemaId),
    '',
    '### Output contract',
    '',
    ...outputContractLines(version.outputSchemaId),
    '',
    '### Model parameters',
    '',
    ...modelHintLines(version.modelHints),
    '',
    draft
      ? `Version ${versionLabel(
          version
        )} read; draft ${draft} open: fetch it with version draft.`
      : `Version ${versionLabel(version)} read; no draft open.`,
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
  const text = await skillTextOf(found, group, false, { reader });
  return [NEVER_RUN, '', text, '', await contractSection(found)].join('\n');
}

module.exports = { contractTextOf, NEVER_RUN };
