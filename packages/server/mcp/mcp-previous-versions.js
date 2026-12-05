'use strict';

/**
 * A version of a skill or an expertise read by its number (ADR 0031, epic
 * #1662). Previous versions are for whoever manages the platform, who has
 * the skills and expertises in charge: through any connection, a client
 * company's included, among the items that company reads. Any other user
 * reads the active version alone, by its number as without one. A draft is
 * never read by its number: whoever manages the platform reads it as `draft`
 * (ADR 0037), with every feature skill. What may not be read is answered as
 * one that does not exist.
 */

const { Expertises, LePatronSkills } = require('../common/models.common.js');
const { SkillStatuses } = require('../ai-skill/constant/skill-constants.js');
const { versionLabel } = require('../ai-skill/services/version-helpers.js');
const {
  releaseNoteOf,
  changeLogOf,
} = require('../ai-skill/services/release-texts.js');
const { isConsultant } = require('./mcp-identity.js');
const {
  findServed,
} = require('../ai-skill/repositories/published.repository.js');
const { audienceFilter } = require('../ai-skill/services/audience.js');
const { openDraftOf } = require('../ai-skill/services/version-helpers.js');
const { seenBy, DATING_FIELDS } = require('./mcp-catalog-dates.js');
const { readableExpertise } = require('./mcp-expertises.js');
const { servedSkill, managedSkill } = require('./mcp-skill-catalog.js');

/** A version number as an assistant writes it: `2.1`. */
const VERSION_PATTERN = /^\d{1,4}\.\d{1,4}$/;

// What a version read by its number keeps: what an assistant reads of it,
// never a skill's test cases.
const VERSION_FIELDS = [
  'versionMajor',
  'versionMinor',
  'status',
  'activatedAt',
  'updatedAt',
  'releaseNotes',
  'changelog',
  'sources',
  'body',
  'examplesGood',
  'examplesBad',
  'nature',
  'procedure',
  'systemPrompt',
  'skillBody',
  'consumedExpertiseIds',
  'inputSchemaId',
  'outputSchemaId',
  'inputTemplate',
  'modelHints',
];

// What the draft of an item is read with: what a version keeps, and what
// describes the item.
const DRAFT_FIELDS = {
  doc: [
    'skillId',
    'expertiseId',
    'title',
    'description',
    'pitch',
    ...DATING_FIELDS,
  ],
  version: VERSION_FIELDS,
};

const KINDS = {
  expertise: {
    Model: Expertises,
    idField: 'expertiseId',
    current: (id, group) => readableExpertise(id, group),
  },
  skill: {
    Model: LePatronSkills,
    idField: 'skillId',
    // Whoever manages the platform reads every feature skill (ADR 0037).
    current: (id, group, user) =>
      isConsultant(user) ? managedSkill(id, group) : servedSkill(id, group),
  },
};

// Published, then replaced or still in use: never a draft, nor a version
// archived without ever being published.
const isPublished = (version) =>
  version.status === SkillStatuses.ACTIVE ||
  (version.status === SkillStatuses.ARCHIVED && Boolean(version.activatedAt));

async function publishedVersions({ Model, idField }, id) {
  const projection = Object.fromEntries(
    VERSION_FIELDS.map((field) => [`versions.${field}`, 1])
  );
  const doc = await Model.findOne({ [idField]: String(id) }, projection).lean();
  return (doc?.versions || []).filter(isPublished);
}

async function storedVersion(read, id, label) {
  return (await publishedVersions(read, id)).find(
    (version) => versionLabel(version) === label
  );
}

const byNumber = (a, b) =>
  a.versionMajor - b.versionMajor || a.versionMinor - b.versionMinor;

/**
 * The published versions of an item after one up to another, in order, for
 * whoever manages the platform: what a comparison explains with their
 * release notes. The item must be one the connected company reads.
 *
 * @returns {Promise<Array<Object>>} the stored versions, the oldest first
 */
async function versionsBetween(kind, id, from, to) {
  const [older, newer] = [from, to].sort(byNumber);
  return (await publishedVersions(KINDS[kind], id))
    .filter((v) => byNumber(v, older) > 0 && byNumber(v, newer) <= 0)
    .sort(byNumber);
}

/**
 * A version of an item by its number, as the user may read it, or null.
 *
 * @param {'skill'|'expertise'} kind
 * @param {string} id the item's id
 * @param {string} label the version's number, `2.1`
 * @param {{ user: Object, group: Object }} identity
 * @returns {Promise<{ doc, version, draft: false }|null>} the version dated
 *   as the connected company sees it
 */
async function versionByNumber(kind, id, label, { user, group }) {
  if (label === DRAFT) return openDraft(kind, id, { user, group });
  if (!VERSION_PATTERN.test(String(label))) return null;
  const read = KINDS[kind];
  // The item must be one the connected company reads, in its active version.
  const current = await read.current(id, group, user);
  if (!current) return null;
  const active = versionLabel(current.version) === label;
  if (!active && !isConsultant(user)) return null;
  const version = await storedVersion(read, id, label);
  if (!version) return null;
  return seenBy(group)({ doc: current.doc, version, draft: false });
}

/** What names the open draft of an item, in place of a number. */
const DRAFT = 'draft';

/**
 * The open draft of an item, for whoever manages the platform (ADR 0037),
 * among the items the connected company may read, or null.
 *
 * @returns {Promise<{ doc, version, draft: true }|null>}
 */
async function openDraft(kind, id, { user, group }) {
  if (!isConsultant(user)) return null;
  const { Model, idField } = KINDS[kind];
  const [found] = await findServed(
    Model,
    { [idField]: String(id), ...audienceFilter(group) },
    DRAFT_FIELDS,
    { drafts: true }
  );
  // Read by its name, the drafts mode off or on: it says so (draftNotice).
  return found?.draft ? { ...seenBy(group)(found), asked: true } : null;
}

/**
 * The number of an item's active version, as the user may read the item, or
 * null.
 *
 * @returns {Promise<string|null>}
 */
async function activeLabelOf(kind, id, { user, group }) {
  const current = await KINDS[kind].current(id, group, user);
  return current ? versionLabel(current.version) : null;
}

/**
 * The number of an item's open draft, or null.
 *
 * @param {'skill'|'expertise'} kind
 * @param {string} id
 * @returns {Promise<string|null>}
 */
async function draftLabelOf(kind, id) {
  const { Model, idField } = KINDS[kind];
  const doc = await Model.findOne(
    { [idField]: String(id) },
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
 * The published versions of an item the connected company reads, the oldest
 * first, or null when it reads no such item: what a refusal names, for an
 * assistant to pick an existing version rather than guess.
 *
 * @param {'skill'|'expertise'} kind
 * @param {string} id
 * @param {Object} group the connected company
 * @returns {Promise<string[]|null>}
 */
async function publishedLabelsOf(kind, id, group, user) {
  const read = KINDS[kind];
  if (!(await read.current(id, group, user))) return null;
  return (await publishedVersions(read, id)).sort(byNumber).map(versionLabel);
}

/**
 * What `fetch` adds of a version read by its number: its release note, and
 * its change log for whoever manages the platform.
 */
function versionTexts({ version }, user) {
  return {
    releaseNotes: releaseNoteOf(version),
    ...(isConsultant(user) && { changelog: changeLogOf(version) }),
  };
}

module.exports = {
  versionByNumber,
  versionsBetween,
  versionTexts,
  publishedLabelsOf,
  draftLabelOf,
  activeLabelOf,
  openDraft,
  VERSION_PATTERN,
  DRAFT,
};
