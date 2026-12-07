'use strict';

/**
 * What `fetch` reads of a skill, and what it answers when it reads nothing
 * of a skill or an expertise (ADR 0031, ADR 0037): whoever manages the
 * platform reads every feature skill with its skill contract, and is told
 * what is missing; anyone else reads what is served, and learns nothing of
 * what exists.
 */

const { managedSkill, SKILL_KIND } = require('./mcp-skill-catalog.js');
const { readableSkill } = require('./mcp-skill-resources.js');
const { readerOf } = require('./mcp-skill-text.js');
const { catalogTextOf } = require('./mcp-catalog-text.js');
const { missingText } = require('./mcp-version-refusals.js');
const { EXPERTISE_KIND } = require('./mcp-expertises.js');

// A skill as the user reads it: served, or for whoever manages the platform
// (ADR 0037) every feature skill, with its skill contract, outside the drafts
// mode, which serves what an assistant runs.
async function skillReadOf(key, identity) {
  const { group, drafts } = identity;
  if (!readerOf(identity).consultant || drafts) {
    return readableSkill(key, identity);
  }
  const found = await managedSkill(key, group);
  if (!found) return null;
  return {
    found,
    text: await catalogTextOf('skill', found, identity, { managed: true }),
  };
}

const NOT_FOUND = 'Not found: no such document, or this user may not read it.';

// What a refusal tells whoever manages the platform of a skill or an
// expertise (ADR 0037): what is missing, and what there is instead. Anyone
// else learns nothing of what exists.
async function notFoundText(id, identity, version) {
  const [kind, key] = String(id).split(/:(.*)/s);
  const catalogKind = { [EXPERTISE_KIND]: 'expertise', [SKILL_KIND]: 'skill' }[
    kind
  ];
  if (!catalogKind || !key) return NOT_FOUND;
  return (await missingText(catalogKind, key, version, identity)) || NOT_FOUND;
}

module.exports = { skillReadOf, notFoundText, NOT_FOUND };
