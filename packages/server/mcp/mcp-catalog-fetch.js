'use strict';

/**
 * What `fetch` reads of a skill, and what it answers when it reads nothing
 * of a skill or an expertise (ADR 0031, ADR 0037): whoever manages the
 * platform reads every feature skill with its skill contract, and is told
 * what is missing; anyone else reads what is served, and learns nothing of
 * what exists.
 */

const { isTask, managedSkill, SKILL_KIND } = require('./mcp-skill-catalog.js');
const { readableSkill } = require('./mcp-skill-resources.js');
const { readerOf } = require('./mcp-skill-text.js');
const { versionTextOf } = require('./mcp-version-resources.js');
const { contractTextOf } = require('./mcp-skill-contract.js');
const {
  publishedLabelsOf,
  draftLabelOf,
} = require('./mcp-previous-versions.js');
const { EXPERTISE_KIND } = require('./mcp-expertises.js');

// A skill at a version read by its number or as its draft: for whoever
// manages the platform, a feature skill with its skill contract (ADR 0037).
function versionSkillText(found, identity) {
  const reader = readerOf(identity);
  if (reader.consultant && !isTask(found.version)) {
    return contractTextOf(found, identity.group, reader);
  }
  return versionTextOf('skill', found, identity.group, reader);
}

// A skill as the user reads it: served, or for whoever manages the platform
// (ADR 0037) every feature skill, with its skill contract, outside the drafts
// mode, which serves what an assistant runs.
async function skillReadOf(key, identity) {
  const reader = readerOf(identity);
  const { group, drafts } = identity;
  if (!reader.consultant || drafts) {
    return readableSkill(key, group, drafts, reader);
  }
  const found = await managedSkill(key, group);
  if (!found) return null;
  if (isTask(found.version)) return readableSkill(key, group, false, reader);
  return { found, text: await contractTextOf(found, group, reader) };
}

const NOT_FOUND = 'Not found: no such document, or this user may not read it.';

// What a refusal tells whoever manages the platform of a skill or an
// expertise (ADR 0037): whether the item or the version is missing, and the
// versions there are. Anyone else learns nothing of what exists.
async function notFoundText(id, identity, version) {
  const [kind, key] = String(id).split(/:(.*)/s);
  const catalogKind = { [EXPERTISE_KIND]: 'expertise', [SKILL_KIND]: 'skill' }[
    kind
  ];
  if (!catalogKind || !key || !readerOf(identity).consultant) return NOT_FOUND;
  const labels = await publishedLabelsOf(
    catalogKind,
    key,
    identity.group,
    identity.user
  );
  if (!labels) {
    return `Not found: no ${catalogKind} ${key} this user may read; search, find_skills or find_applicable_expertises give the ids.`;
  }
  const draft = await draftLabelOf(catalogKind, key);
  const asked = version === 'draft' ? 'open draft' : `version ${version}`;
  return `Not found: no ${asked} of the ${catalogKind} ${key}; its published versions: ${
    labels.join(', ') || 'none'
  }; draft: ${draft || 'none'}. A draft is read with version draft.`;
}

module.exports = { skillReadOf, versionSkillText, notFoundText, NOT_FOUND };
