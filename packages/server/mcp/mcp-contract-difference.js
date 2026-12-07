'use strict';

/**
 * What changed in a feature skill's skill contract between two versions
 * (ADR 0037), beside the sections of its text: the input template line by
 * line, the input schema and its fields, the output contract, the model
 * parameters, the test cases matched by name, and the nature. What did not
 * change is left out. For whoever manages the platform: the test cases are
 * read here, never by the reading of published skills.
 */

const { z } = require('zod');
const { describeFields } = require('../ai-skill/schemas/describe-schema.js');
const { LePatronSkills } = require('../common/models.common.js');
const {
  findTestCases,
} = require('../ai-skill/repositories/published.repository.js');
const { getSchema } = require('../ai-skill/schemas/index.js');
const { versionLabel } = require('../ai-skill/services/version-helpers.js');
const {
  validateTemplateCoherence,
} = require('../ai-skill/services/template-coherence.js');
const { natureOf, MODEL_HINTS } = require('./mcp-skill-catalog.js');
const { withoutTestCases } = require('./mcp-skill-test-cases.js');

const fieldsByName = (schema) =>
  new Map(describeFields(schema).fields.map((field) => [field.name, field]));

/**
 * The fields a schema gained or lost, those turned required or optional,
 * and those whose type changed, as the back office describes them
 * (`describeFields`): the expertise the feature gives is no field of it.
 *
 * @param {import('zod').ZodTypeAny} from
 * @param {import('zod').ZodTypeAny} to
 */
function schemaFieldDifference(from, to) {
  const before = fieldsByName(from);
  const after = fieldsByName(to);
  const kept = [...after.values()].filter(({ name }) => before.has(name));
  const named = ({ name, required }) => ({ name, required });
  return {
    gained: [...after.values()]
      .filter(({ name }) => !before.has(name))
      .map(named),
    lost: [...before.values()]
      .filter(({ name }) => !after.has(name))
      .map(named),
    nowRequired: kept
      .filter(({ name, required }) => required && !before.get(name).required)
      .map(({ name }) => name),
    nowOptional: kept
      .filter(({ name, required }) => !required && before.get(name).required)
      .map(({ name }) => name),
    retyped: kept
      .filter(({ name, type }) => type !== before.get(name).type)
      .map(({ name, type }) => ({
        name,
        from: before.get(name).type,
        to: type,
      })),
  };
}

/**
 * The lines of a text missing from another, compared as they are: what the
 * comparison of sections and of templates tells as gained and lost.
 *
 * @param {string[]} lines
 * @param {string[]} others
 * @returns {string[]}
 */
const missingFrom = (lines, others) => {
  const left = new Set(others);
  return lines.filter((line) => !left.has(line));
};

const linesOf = (text) => String(text || '').split('\n');

function templateDifference(from, to) {
  if ((from || '') === (to || '')) return null;
  const before = linesOf(from);
  const after = linesOf(to);
  return {
    gained: missingFrom(after, before),
    lost: missingFrom(before, after),
  };
}

function schemaDifference(fromId, toId) {
  if ((fromId || '') === (toId || '')) return null;
  const from = fromId ? getSchema(fromId) : undefined;
  const to = toId ? getSchema(toId) : undefined;
  return {
    from: fromId || null,
    to: toId || null,
    fromDeclared: Boolean(from),
    toDeclared: Boolean(to),
    ...(from && to && { fields: schemaFieldDifference(from, to) }),
  };
}

function hintDifference(from = {}, to = {}) {
  const value = (hints, name) => hints?.[name] ?? null;
  const changed = MODEL_HINTS.filter(
    (name) => value(from, name) !== value(to, name)
  ).map((name) => ({ name, from: value(from, name), to: value(to, name) }));
  return changed.length ? changed : null;
}

const sameCase = (a, b) =>
  JSON.stringify([a.input, a.expectedOutput ?? null, a.notes ?? null]) ===
  JSON.stringify([b.input, b.expectedOutput ?? null, b.notes ?? null]);

function duplicateNamesOf(...lists) {
  const duplicates = new Set();
  lists.forEach((cases) => {
    const seen = new Set();
    cases.forEach(({ name }) => {
      if (seen.has(name)) duplicates.add(name);
      seen.add(name);
    });
  });
  return [...duplicates];
}

// The test cases added, removed or changed, matched by name, in order when
// two share one.
function testCaseDifference(from = [], to = []) {
  const left = [...from];
  const added = [];
  const changed = [];
  to.forEach((after) => {
    const index = left.findIndex(({ name }) => name === after.name);
    if (index < 0) {
      added.push(after.name);
      return;
    }
    const [before] = left.splice(index, 1);
    if (!sameCase(before, after)) changed.push(after.name);
  });
  const removed = left.map(({ name }) => name);
  const duplicateNames = duplicateNamesOf(from, to);
  if (!added.length && !removed.length && !changed.length) {
    return duplicateNames.length
      ? { added, removed, changed, duplicateNames }
      : null;
  }
  return {
    added,
    removed,
    changed,
    ...(duplicateNames.length && { duplicateNames }),
  };
}

// The fields the newer version's template cites that this instance's code
// does not declare, by the check of the publication: it waits for a
// deployment.
function undeclaredOf({ inputTemplate, inputSchemaId }) {
  const { unknownFields } = validateTemplateCoherence(
    inputTemplate,
    inputSchemaId
  );
  return unknownFields.length ? unknownFields : null;
}

// What changed in the test cases, when both versions' are read: through a
// connection to the platform company, of versions that came with them.
async function testCasesPart(skillId, older, newer, group) {
  if ([older, newer].some((version) => withoutTestCases(version, group))) {
    return null;
  }
  const [fromCases, toCases] = await findTestCases(
    LePatronSkills,
    { skillId: String(skillId) },
    [versionLabel(older), versionLabel(newer)]
  );
  return testCaseDifference(fromCases, toCases);
}

/**
 * What changed in the skill contract between two versions of a skill, or
 * null when neither is a feature skill's version.
 *
 * @param {string} skillId
 * @param {Object} older a stored version
 * @param {Object} newer a stored version
 * @param {Object} group the connected company: the test cases are compared
 *   through a connection to the platform company only
 * @returns {Promise<Object|null>}
 */
async function contractDifference(skillId, older, newer, group) {
  const natures = [natureOf(older), natureOf(newer)];
  if (!natures.includes('feature')) return null;
  const parts = {
    nature:
      natures[0] === natures[1] ? null : { from: natures[0], to: natures[1] },
    inputTemplate: templateDifference(older.inputTemplate, newer.inputTemplate),
    inputSchema: schemaDifference(older.inputSchemaId, newer.inputSchemaId),
    outputSchema: schemaDifference(older.outputSchemaId, newer.outputSchemaId),
    modelHints: hintDifference(older.modelHints, newer.modelHints),
    testCases: await testCasesPart(skillId, older, newer, group),
    undeclaredFields: undeclaredOf(newer),
  };
  return Object.fromEntries(
    Object.entries(parts).filter(([, value]) => value !== null)
  );
}

// What compare_versions answers of it.
const LINES = z.object({
  gained: z.array(z.string()),
  lost: z.array(z.string()),
});
const FIELD = z.object({ name: z.string(), required: z.boolean() });
const SCHEMA_CHANGE = z.object({
  from: z.string().nullable(),
  to: z.string().nullable(),
  fromDeclared: z.boolean(),
  toDeclared: z.boolean(),
  fields: z
    .object({
      gained: z.array(FIELD),
      lost: z.array(FIELD),
      nowRequired: z.array(z.string()),
      nowOptional: z.array(z.string()),
      retyped: z.array(
        z.object({ name: z.string(), from: z.string(), to: z.string() })
      ),
    })
    .optional(),
});
const CONTRACT = z.object({
  nature: z.object({ from: z.string(), to: z.string() }).optional(),
  inputTemplate: LINES.optional(),
  inputSchema: SCHEMA_CHANGE.optional(),
  outputSchema: SCHEMA_CHANGE.optional(),
  modelHints: z
    .array(
      z.object({
        name: z.string(),
        from: z.number().nullable(),
        to: z.number().nullable(),
      })
    )
    .optional(),
  testCases: z
    .object({
      added: z.array(z.string()),
      removed: z.array(z.string()),
      changed: z.array(z.string()),
      duplicateNames: z.array(z.string()).optional(),
    })
    .optional(),
  undeclaredFields: z.array(z.string()).optional(),
});

module.exports = {
  contractDifference,
  testCaseDifference,
  schemaFieldDifference,
  missingFrom,
  CONTRACT,
};
