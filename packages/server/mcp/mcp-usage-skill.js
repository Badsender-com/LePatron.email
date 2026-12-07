'use strict';

/**
 * The usage skill (ADR 0034): how to use LePatron, tool by tool, written
 * with the code in `usage-skill.md`, in English, and changed with it. No skill
 * of the catalog: no one publishes it, and every company is served it, as an
 * installed skill, as a resource, which the server's instructions point to,
 * and through fetch (`skill:using-lepatron`), which every client calls (ADR
 * 0038). A test checks that it names every tool the server registers, and no
 * other.
 */

const fs = require('fs');
const path = require('path');
const createError = require('http-errors');
const { skillEntry } = require('@modelcontextprotocol/server/ext/skills');
const { withGuidance } = require('./mcp-guidance.js');
const { BASE_URI } = require('./mcp-installed-skills-uri.js');
const ERROR_CODES = require('../constant/error-codes.js');
const {
  UsageSkillId: USAGE_NAME,
} = require('../ai-skill/constant/skill-constants.js');
const USAGE_URI = `${BASE_URI}${USAGE_NAME}/SKILL.md`;

// The rules it shares with the server's instructions and the skills are
// written once, in mcp-guidance.js, and placed at load.
const files = {
  'SKILL.md': withGuidance(
    fs.readFileSync(path.join(__dirname, 'usage-skill.md'), 'utf8')
  ),
};
let entry;

/**
 * The usage skill, its files and its entry, the same for everyone.
 *
 * @returns {Promise<{ files: Object, entry: Object }>}
 */
async function usageSkill() {
  entry = entry || (await skillEntry(USAGE_NAME, files, { baseUri: BASE_URI }));
  return { files, entry };
}

// As a resource, for the clients without the Skills extension.
const USAGE_RESOURCE = {
  uri: USAGE_URI,
  name: USAGE_NAME,
  title: 'Using LePatron',
  description:
    'How to use LePatron, tool by tool: read it before calling a LePatron tool for the first time.',
  mimeType: 'text/markdown',
};

// What the tools an assistant calls first say (ADR 0038): some clients pass
// neither the server's instructions nor its resources, every one reads the
// tools' descriptions.
const USAGE_POINTER = `Read the usage skill first: fetch skill:${USAGE_NAME}.`;
// What a tool that leaves a draft or closes what others reported says (ADR
// 0038): no parameter carries the agreement, the conversation does.
const AFTER_AGREEMENT =
  'Call it only once the user agreed to it in the conversation: offer it first, and wait for a yes.';

// What fetch answers to a version of it (ADR 0038).
const USAGE_HAS_NO_VERSIONS = `The usage skill has no versions: it ships with LePatron's code. Fetch skill:${USAGE_NAME} without a version.`;

/**
 * The usage skill as fetch reads it (ADR 0038): the text its resource serves.
 *
 * @param {string} id the id fetch was given
 */
const usageDocument = (id) => ({
  id,
  title: USAGE_RESOURCE.title,
  text: files['SKILL.md'],
  url: USAGE_URI,
  metadata: {},
});

/**
 * The refusal of a skill named as the usage skill, said to the assistant in
 * a sentence it acts on; any other error is thrown again.
 *
 * @param {Error} err
 */
function toldOfReservedName(err) {
  if (err?.message !== ERROR_CODES.SKILL_ID_RESERVED) throw err;
  throw createError(
    400,
    `"${err.skillId}" is reserved: it names the usage skill, which ships with LePatron's code. Choose another skillId.`
  );
}

module.exports = {
  usageSkill,
  toldOfReservedName,
  usageDocument,
  USAGE_HAS_NO_VERSIONS,
  USAGE_POINTER,
  AFTER_AGREEMENT,
  USAGE_NAME,
  USAGE_URI,
  USAGE_RESOURCE,
};
