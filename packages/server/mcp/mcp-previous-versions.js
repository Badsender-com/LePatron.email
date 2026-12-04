'use strict';

/**
 * A version of a skill or an expertise read by its number (ADR 0031, epic
 * #1662). Previous versions are for whoever manages the platform, who has
 * the skills and expertises in charge: through any connection, a client
 * company's included, among the items that company reads. Any other user
 * reads the active version alone, by its number as without one. A draft is
 * never read this way, and what may not be read is answered as one that does
 * not exist.
 */

const { Expertises, LePatronSkills } = require('../common/models.common.js');
const { versionLabel } = require('../ai-skill/services/version-helpers.js');
const {
  releaseNoteOf,
  changeLogOf,
} = require('../ai-skill/services/release-texts.js');
const {
  findPublishedVersions,
} = require('../ai-skill/repositories/published.repository.js');
const { isConsultant } = require('./mcp-identity.js');
const { seenBy } = require('./mcp-catalog-dates.js');
const { readableExpertise } = require('./mcp-expertises.js');
const { servedSkill } = require('./mcp-skill-catalog.js');

/** A version number as an assistant writes it: `2.1`. */
const VERSION_PATTERN = /^\d{1,4}\.\d{1,4}$/;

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
  'inputSchemaId',
  'outputSchemaId',
];

const KINDS = {
  expertise: {
    Model: Expertises,
    idField: 'expertiseId',
    current: (id, group) => readableExpertise(id, group),
  },
  skill: {
    Model: LePatronSkills,
    idField: 'skillId',
    current: (id, group) => servedSkill(id, group),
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
 * @param {string} label the version's number, `2.1`
 * @param {{ user: Object, group: Object }} identity
 * @returns {Promise<{ doc, version, draft: false, previous: boolean }|null>}
 *   the version dated as the connected company sees it, previous when it is
 *   not the active one
 */
async function versionByNumber(kind, id, label, { user, group }) {
  if (!VERSION_PATTERN.test(String(label))) return null;
  const read = KINDS[kind];
  // The item must be one the connected company reads, in its active version.
  const current = await read.current(id, group);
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
async function publishedLabelsOf(kind, id, group) {
  const read = KINDS[kind];
  if (!(await read.current(id, group))) return null;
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
  VERSION_PATTERN,
};
