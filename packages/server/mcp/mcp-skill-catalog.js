'use strict';

const { LePatronSkills } = require('../common/models.common.js');
const {
  findServed,
} = require('../ai-skill/repositories/published.repository.js');
const {
  SkillNatures,
  isReservedSkillId,
} = require('../ai-skill/constant/skill-constants.js');
const { describeSchema } = require('../ai-skill/schemas/describe-schema.js');
const {
  PLACEHOLDER_REGEX,
} = require('../ai-skill/services/prompt-builder.service.js');
const { audienceFilter } = require('../ai-skill/services/audience.js');
const {
  ModelHintsSchema,
} = require('../ai-skill/models/le-patron-skill.schema.js');
const { seenBy, DATING_FIELDS } = require('./mcp-catalog-dates.js');

// The expertise a feature skill applies is composed by the feature that calls
// it in the app (findApplicable, with that feature's own scope). An assistant
// has no such feature: it finds the expertises itself, never as an argument.
const EXPERTISE_FIELD = 'expertise';

const uriOf = (skillId) => `lepatron://skills/${skillId}`;

// The kind of a skill among the results of search, the first part of their
// id (`skill:<skillId>`).
const SKILL_KIND = 'skill';
const SKILL_ID_PREFIX = `${SKILL_KIND}:`;

/** A skillId, from itself or from the id search gives it. */
const bareSkillId = (id) =>
  id.startsWith(SKILL_ID_PREFIX) ? id.slice(SKILL_ID_PREFIX.length) : id;
// The nature of a skill is its active version's (ADR 0013). One stored before
// natures were versioned has none, and is a feature skill.
const natureOf = (version) => version.nature || SkillNatures.FEATURE;
const isTask = (version) => natureOf(version) === SkillNatures.TASK;

// What each read keeps of a skill and of its active version: a listing names
// a skill and its arguments, a read runs it; both date it for the company
// (ADR 0031).
const LISTED = {
  doc: [
    'skillId',
    'title',
    'description',
    'pitch',
    'servedToAssistants',
    ...DATING_FIELDS,
  ],
  version: ['nature', 'inputSchemaId', 'inputTemplate', 'updatedAt'],
};
const READ = {
  doc: LISTED.doc,
  version: [
    ...LISTED.version,
    'systemPrompt',
    'skillBody',
    'procedure',
    'consumedExpertiseIds',
    'sources',
  ],
};

// What reaches assistants (ADR 0013): a published skill the company may use,
// a task skill always, a feature skill only when the skill is marked so; in
// drafts mode, at its open draft, one never published too (#1385). The nature
// is the one of the version served. Never a skill stored under the usage
// skill's name, which the code alone serves (ADR 0038).
const isServed = ({ doc, version }) =>
  !isReservedSkillId(doc.skillId) &&
  (isTask(version) || doc.servedToAssistants === true);

/**
 * The skills a company is served, at their active version, or in drafts mode
 * at their open draft (#1385), by their skillId.
 *
 * @param {Object} group
 * @param {boolean} [drafts]
 * @param {{ content?: boolean, skillId?: RegExp }} [options] whether each
 *   is read to be run, not only listed; which skillIds, all by default
 */
async function servedSkills(group, drafts = false, options = {}) {
  const { content = false, skillId } = options;
  const found = await findServed(
    LePatronSkills,
    { ...(skillId && { skillId }), ...audienceFilter(group) },
    content ? READ : LISTED,
    { drafts }
  );
  return found
    .filter(isServed)
    .map(seenBy(group))
    .sort((a, b) => a.doc.skillId.localeCompare(b.doc.skillId));
}

// What naming a served skill reads: whether it is served, and its version.
const NAMED = { doc: ['skillId', 'servedToAssistants'], version: ['nature'] };

// The skills among `ids` served to the company, by name and version only: in
// drafts mode, at their open draft (#1385).
async function namedSkills(ids, group, drafts = false) {
  const found = await findServed(
    LePatronSkills,
    { skillId: { $in: ids.map(String) }, ...audienceFilter(group) },
    NAMED,
    { drafts }
  );
  return found.filter(isServed);
}

async function servedSkill(skillId, group, drafts = false) {
  const [found] = await findServed(
    LePatronSkills,
    { skillId: String(skillId), ...audienceFilter(group) },
    READ,
    { drafts }
  );
  return found && isServed(found) ? seenBy(group)(found) : null;
}

/**
 * What a feature skill's version holds of its skill contract (ADR 0037),
 * beside its test cases, which are read apart (`findTestCases`): what a
 * change of code touches. Read whole by whoever manages the platform, and
 * with every version read by its number.
 */
const CONTRACT_FIELDS = [
  'inputTemplate',
  'inputSchemaId',
  'outputSchemaId',
  'modelHints',
];

/** The model parameters a version may set, as the model declares them. */
const MODEL_HINTS = Object.keys(ModelHintsSchema.paths);

// What whoever manages the platform reads of a skill (ADR 0037): what is
// served, and the rest of a feature skill's contract.
const MANAGED = {
  doc: READ.doc,
  version: [...new Set([...READ.version, ...CONTRACT_FIELDS])],
};

/**
 * A skill as whoever manages the platform reads it (ADR 0037): at its active
 * version, served to assistants or not, among the skills the connected
 * company may read. Never for anyone else: the caller checks who reads.
 *
 * @param {string} skillId
 * @param {Object} group the connected company
 * @returns {Promise<{ doc, version, draft: false }|null>}
 */
async function managedSkill(skillId, group) {
  const [found] = await findServed(
    LePatronSkills,
    { skillId: String(skillId), ...audienceFilter(group) },
    MANAGED
  );
  return found ? seenBy(group)(found) : null;
}

// The paths a template places: `{{input.brand.name}}` gives `brand.name`.
function placeholderPaths(template) {
  const paths = new Set();
  String(template || '').replace(PLACEHOLDER_REGEX, (_match, path) => {
    paths.add(path);
    return '';
  });
  return [...paths];
}

const isExpertisePath = (path) => path.split('.')[0] === EXPERTISE_FIELD;

/**
 * Whether a feature skill applies expertises: its input schema takes them, or
 * its template places them.
 *
 * @param {Object} version the served version
 * @returns {boolean}
 */
function usesExpertise(version) {
  const described = describeSchema(version.inputSchemaId);
  if (described) return described.hasExpertiseField;
  return placeholderPaths(version.inputTemplate).some(isExpertisePath);
}

// What an assistant is told of the expertises a feature skill applies, since
// LePatron attaches none to it here.
const EXPERTISE_NOTICE =
  'This skill applies expertises, which are not attached to it here. Before running it, find the ones that apply to the piece of the email you work on with find_applicable_expertises, read them, and apply them.';

/**
 * The arguments of a skill's prompt. A task skill takes none: the user brings
 * what it needs into the conversation. A feature skill takes the fields of its
 * input schema when the code knows it, else the placeholders of its template,
 * all optional, so a skill for assistants needs no deployment. An argument is
 * a string, so a dotted placeholder is an argument by its whole path
 * (`brand.name`), which `inputOf` puts back where the template reads it.
 */
function argumentsOf({ version }) {
  if (isTask(version)) return [];
  const described = describeSchema(version.inputSchemaId);
  if (described) {
    return described.fields.map(({ name, required, description }) => ({
      name,
      description: description || `The ${name} the skill works on.`,
      required,
    }));
  }
  return placeholderPaths(version.inputTemplate)
    .filter((path) => !isExpertisePath(path))
    .map((name) => ({
      name,
      description: `Fills {{${name}}} in the skill's template.`,
      required: false,
    }));
}

/**
 * Whether the client sent an argument: its own key only, so a name every
 * object inherits (`toString`) is not mistaken for one.
 *
 * @param {Object} args the arguments the client sends
 * @param {string} name
 * @returns {boolean}
 */
const isSent = (args, name) =>
  Object.hasOwn(args, name) && args[name] !== undefined;

// Never a key of the input: it would reach the prototype of every object.
const UNSAFE_KEYS = new Set(['__proto__', 'constructor', 'prototype']);

/**
 * The input a skill's template reads, from the prompt's arguments: only the
 * arguments the skill declares, each at its path. A value already in place
 * keeps it, so `brand` and `brand.name` never overwrite each other.
 *
 * @param {Object} found the served skill and its version
 * @param {Object} args the arguments the client sends, strings by name
 * @returns {Object}
 */
function inputOf(found, args) {
  const input = Object.create(null);
  argumentsOf(found).forEach(({ name }) => {
    const keys = name.split('.');
    if (!isSent(args, name) || keys.some((key) => UNSAFE_KEYS.has(key))) {
      return;
    }
    const last = keys.pop();
    let node = input;
    for (const key of keys) {
      if (node[key] === undefined) node[key] = Object.create(null);
      if (typeof node[key] !== 'object') return;
      node = node[key];
    }
    if (node[last] === undefined) node[last] = args[name];
  });
  return input;
}

module.exports = {
  uriOf,
  SKILL_KIND,
  bareSkillId,
  natureOf,
  isTask,
  isServed,
  servedSkills,
  servedSkill,
  managedSkill,
  namedSkills,
  argumentsOf,
  inputOf,
  isSent,
  usesExpertise,
  EXPERTISE_NOTICE,
  CONTRACT_FIELDS,
  MODEL_HINTS,
};
