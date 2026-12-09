'use strict';

/**
 * Where the publication of a skill or an expertise stands (ADR 0031, epic
 * #1662), so a super admin checks a publication without another tool:
 * `active` with its active version and when it was published, dated as the
 * reader's company sees it, or `unpublished` when no version of it was
 * ever published. Whatever version the reader reads, a draft in the drafts mode
 * or a previous version by its number, it says the active publication.
 */

const { Expertises, LePatronSkills } = require('../common/models.common.js');
const {
  findServed,
} = require('../ai-skill/repositories/published.repository.js');
const { versionLabel } = require('../ai-skill/services/version-helpers.js');
const { audienceFilter } = require('../ai-skill/services/audience.js');
const {
  publishedAtOf,
  seenBy,
  DATING_FIELDS,
} = require('./mcp-catalog-dates.js');

const NEVER_PUBLISHED = Object.freeze({
  status: 'unpublished',
  version: null,
  publishedAt: null,
});

const READS = {
  expertise: { Model: Expertises, idField: 'expertiseId' },
  skill: { Model: LePatronSkills, idField: 'skillId' },
};

/** The publication of an item read at its active version. */
const publicationOf = ({ version }) => ({
  status: 'active',
  version: versionLabel(version),
  publishedAt: publishedAtOf(version),
});

// The active versions of these items, as the company sees them, by id.
async function activeVersions(kind, ids, group) {
  const { Model, idField } = READS[kind];
  const found = await findServed(
    Model,
    { [idField]: { $in: ids.map(String) }, ...audienceFilter(group) },
    { doc: [idField, ...DATING_FIELDS], version: [] },
    { drafts: false }
  );
  return new Map(
    found.map(seenBy(group)).map((item) => [item.doc[idField], item])
  );
}

/**
 * The publication of each item read, by id: that of the version read when
 * it is the active one, else read again.
 *
 * @param {'skill'|'expertise'} kind
 * @param {Array<{ doc, version, draft }>} items as they are read
 * @param {Object} group the reader's company
 * @param {{ previous?: boolean }} [options] the items are read at another
 *   version than the active one
 * @returns {Promise<Map<string, Object>>}
 */
async function publicationsOf(kind, items, group, { previous = false } = {}) {
  const { idField } = READS[kind];
  const toRead = items
    .filter((item) => previous || item.draft)
    .map((item) => item.doc[idField]);
  const active = toRead.length
    ? await activeVersions(kind, toRead, group)
    : new Map();
  return new Map(
    items.map((item) => {
      const id = item.doc[idField];
      if (!previous && !item.draft) return [id, publicationOf(item)];
      return [
        id,
        active.has(id) ? publicationOf(active.get(id)) : NEVER_PUBLISHED,
      ];
    })
  );
}

/** The publication of one item read. */
async function publicationFor(kind, item, group, options) {
  const { idField } = READS[kind];
  return (await publicationsOf(kind, [item], group, options)).get(
    item.doc[idField]
  );
}

module.exports = { publicationsOf, publicationFor };
