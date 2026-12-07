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
const {
  versionLabel,
  openDraftOf,
} = require('../ai-skill/services/version-helpers.js');
const {
  releaseNoteOf,
  changeLogOf,
} = require('../ai-skill/services/release-texts.js');
const {
  findPublishedVersions,
  findServed,
} = require('../ai-skill/repositories/published.repository.js');
const { isConsultant } = require('./mcp-identity.js');
const { audienceFilter } = require('../ai-skill/services/audience.js');
const { seenBy, DATING_FIELDS } = require('./mcp-catalog-dates.js');
const { readableExpertise } = require('./mcp-expertises.js');
const {
  servedSkill,
  managedSkill,
  CONTRACT_FIELDS,
} = require('./mcp-skill-catalog.js');

/** A version number as an assistant writes it, `2.1`, to put in a pattern. */
const VERSION_NUMBER = '\\d{1,4}\\.\\d{1,4}';
/** A version number, whole. */
const VERSION_PATTERN = new RegExp(`^${VERSION_NUMBER}$`);

// What a version read by its number keeps: what an assistant reads of it.
// The repository adds its number, status and dates, and never reads a
// skill's test cases.
const VERSION_FIELDS = [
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
  ...CONTRACT_FIELDS,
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
    'servedToAssistants',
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
    // Whoever manages the platform reads every feature skill, through fetch
    // and compare_versions only (ADR 0037): anywhere else, what is served.
    current: (id, group, user, managed) =>
      managed && isConsultant(user)
        ? managedSkill(id, group)
        : servedSkill(id, group),
  },
};

// Published, then replaced or still in use, here or where it was received
// from: never a draft, nor a version archived without ever being published.
const publishedVersions = ({ Model, idField }, id) =>
  findPublishedVersions(Model, { [idField]: String(id) }, VERSION_FIELDS);

async function storedVersion(read, id, label) {
  return (await publishedVersions(read, id)).find(
    (version) => versionLabel(version) === label
  );
}

const byNumber = (a, b) =>
  a.versionMajor - b.versionMajor || a.versionMinor - b.versionMinor;

/**
 * The published versions of an item after one up to a later one, in order, for
 * whoever manages the platform: what a comparison explains with their
 * release notes. The item must be one the connected company reads.
 *
 * @returns {Promise<Array<Object>>} the stored versions, the oldest first
 */
async function versionsBetween(kind, id, older, newer) {
  return (await publishedVersions(KINDS[kind], id))
    .filter((v) => byNumber(v, older) > 0 && byNumber(v, newer) <= 0)
    .sort(byNumber);
}

/**
 * A version of an item by its number, as the user may read it, or null.
 *
 * @param {'skill'|'expertise'} kind
 * @param {string} id the item's id
 * @param {string} label the version's number, `2.1`, or `draft`
 * @param {{ user: Object, group: Object }} identity
 * @param {{ managed?: boolean }} [options] whether it is read to be managed,
 *   by `fetch` and `compare_versions` alone (ADR 0037): whoever manages the
 *   platform then reads every feature skill and the open draft. A resource
 *   reads what is served, never a draft.
 * @returns {Promise<{ doc, version, draft: boolean, previous: boolean }|null>}
 *   the version dated as the connected company sees it, previous when it is
 *   not the active one
 */
async function versionByNumber(kind, id, label, identity, options = {}) {
  const { managed = false } = options;
  const { user, group } = identity;
  if (label === DRAFT) return managed ? openDraft(kind, id, identity) : null;
  if (!VERSION_PATTERN.test(String(label))) return null;
  const read = KINDS[kind];
  // The item must be one the connected company reads, in its active version.
  const current = await read.current(id, group, user, managed);
  if (!current) return null;
  const active = versionLabel(current.version) === label;
  if (!active && !isConsultant(user)) return null;
  const version = await storedVersion(read, id, label);
  if (!version) return null;
  return {
    ...seenBy(group)({ doc: current.doc, version, draft: false }),
    previous: !active,
  };
}

/** What names the open draft of an item, in place of a number. */
const DRAFT = 'draft';

/**
 * The open draft of an item, for whoever manages the platform (ADR 0037),
 * among the items the connected company may read, or null.
 *
 * @returns {Promise<{ doc, version, draft: true, named: true }|null>}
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
  // Read by its name, whatever the drafts mode: it says so (draftNotice).
  return found?.draft ? { ...seenBy(group)(found), named: true } : null;
}

/**
 * The number of an item's active version, as `compare_versions` reads the
 * item (managed, ADR 0037), or null.
 *
 * @returns {Promise<string|null>}
 */
async function activeLabelOf(kind, id, { user, group }) {
  const current = await KINDS[kind].current(id, group, user, true);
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
 * first, or null when it reads no such item: what a refusal of `fetch` or
 * `compare_versions` names (managed, ADR 0037), for an assistant to pick an
 * existing version rather than guess.
 *
 * @param {'skill'|'expertise'} kind
 * @param {string} id
 * @param {Object} group the connected company
 * @returns {Promise<string[]|null>}
 */
async function publishedLabelsOf(kind, id, group, user) {
  const read = KINDS[kind];
  if (!(await read.current(id, group, user, true))) return null;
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
  VERSION_NUMBER,
  VERSION_PATTERN,
  DRAFT,
};
