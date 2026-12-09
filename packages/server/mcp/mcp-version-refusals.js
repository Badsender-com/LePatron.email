'use strict';

/**
 * What a refusal of `fetch` or `compare_versions` tells whoever manages the
 * platform of a skill or an expertise it could not read (ADR 0037): whether
 * the item, the version or the open draft is missing, with what there is
 * instead. Written once, for both tools. The code stays NOT_FOUND; anyone
 * else keeps the opaque answer, which tells nothing of what exists.
 */

const { versionLabel } = require('../ai-skill/services/version-helpers.js');
const { isConsultant } = require('./mcp-identity.js');
const {
  publishedLabelsOf,
  openDraft,
  DRAFT,
} = require('./mcp-previous-versions.js');

const HOW_TO_READ = 'Read a version by its number, the open draft as draft.';

// What is missing, as asked: a number, or the open draft.
const missingOf = (label) =>
  label === DRAFT ? 'no open draft' : `no version ${label}`;

// What a refusal says when no version was asked: the active version.
function activeMissing(kind, id, { labels, draft, existing }, drafts) {
  if (!labels) {
    return `Not found: the ${kind} ${id} has no active version, it was never published; its open draft: ${draft}. Read it with version draft.`;
  }
  if (drafts) {
    return `Not found in the drafts mode, which serves no feature skill not marked for assistants: read the ${kind} ${id} with version, a number or draft; ${existing}`;
  }
  return `Not found: the active version of the ${kind} ${id} could not be read; ${existing} ${HOW_TO_READ}`;
}

/**
 * @param {'skill'|'expertise'} kind
 * @param {string} id the item's id
 * @param {string|string[]|undefined} asked the versions asked and not read,
 *   a number or `draft`; none for the active version
 * @param {{ user: Object, group: Object, drafts?: boolean }} identity
 * @returns {Promise<string|null>} what is missing, or null for anyone but
 *   whoever manages the platform, who keeps the caller's opaque answer
 */
async function missingText(kind, id, asked, identity) {
  if (!isConsultant(identity.user)) return null;
  const [labels, found] = await Promise.all([
    publishedLabelsOf(kind, id, identity.group, identity.user),
    openDraft(kind, id, identity),
  ]);
  const draft = found ? versionLabel(found.version) : null;
  if (!labels && !draft) {
    return `Not found: no ${kind} ${id} this user may read; search, find_skills or find_applicable_expertises give the ids.`;
  }
  const existing = `its published versions: ${
    (labels || []).join(', ') || 'none'
  }; its open draft: ${draft || 'none'}.`;
  const missing = [].concat(asked ?? []).filter(Boolean);
  if (!missing.length) {
    return activeMissing(
      kind,
      id,
      { labels, draft, existing },
      identity.drafts
    );
  }
  return `Not found: ${missing
    .map(missingOf)
    .join(' and ')} of the ${kind} ${id}; ${existing} ${HOW_TO_READ}`;
}

module.exports = { missingText };
