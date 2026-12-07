'use strict';

/**
 * The skills a client installs (ADR 0034), through the MCP Skills extension:
 * the skills `find_skills` serves to the connected company, each a directory
 * holding its `SKILL.md`. Built on every request, for who calls then: a skill
 * the company may no longer read is not found, even by a client that
 * installed it. Beside its `SKILL.md`, a skill holds one file under
 * `references/` per expertise its version consumes, among those the company
 * may read. Private to the connection, kept an hour, and not at all in the
 * drafts mode, where a draft changes by the minute. The usage skill comes
 * first, for everyone (mcp-usage-skill.js).
 */

const {
  SkillsExtension,
  skillEntry,
} = require('@modelcontextprotocol/server/ext/skills');
const logger = require('../utils/logger.js');
const { withIdentity } = require('./mcp-identity.js');
const { servedSkills } = require('./mcp-skill-catalog.js');
const {
  asMarkdown,
  readableConsumed,
  readerOf,
} = require('./mcp-skill-text.js');
const expertises = require('./mcp-expertises.js');
const {
  usageSkill,
  USAGE_NAME,
  USAGE_RESOURCE,
} = require('./mcp-usage-skill.js');
const { BASE_URI } = require('./mcp-installed-skills-uri.js');

const HOUR = 3600 * 1000;
const MARKDOWN = 'text/markdown';
// What the Skills extension takes as a name, and as a description.
const NAME = /^[a-z0-9]+(-[a-z0-9]+)*$/;
const MAX_NAME_LENGTH = 64;
const MAX_DESCRIPTION_LENGTH = 1024;

/**
 * A skill's name as a client lists it: its skillId with its dots and
 * underscores turned into hyphens; null when that is no name the extension
 * takes.
 *
 * @param {string} skillId
 * @returns {string|null}
 */
function skillNameOf(skillId) {
  const name = String(skillId).replace(/[._]/g, '-');
  return name.length <= MAX_NAME_LENGTH && NAME.test(name) ? name : null;
}

// For the model: when to use the skill. The pitch, for a person, stands in
// for a description not written yet (ADR 0031).
function descriptionOf(doc) {
  const description = doc.description || doc.pitch || doc.title;
  return Array.from(description).slice(0, MAX_DESCRIPTION_LENGTH).join('');
}

// A JSON string is a YAML double-quoted scalar: any description reads back
// as written.
function skillMarkdown(name, doc, body) {
  return [
    '---',
    `name: ${name}`,
    `description: ${JSON.stringify(descriptionOf(doc))}`,
    '---',
    '',
    body,
    '',
  ].join('\n');
}

/**
 * The skills served, by the name a client lists them with. Of two skillIds
 * giving the same name, the first one stays and the other is logged; a
 * skillId that gives no name is logged too.
 *
 * @param {Object[]} served the served skills, by their skillId
 * @returns {Map<string, Object>}
 */
function installableNames(served) {
  // Its name is the usage skill's.
  const byName = new Map([[USAGE_NAME, null]]);
  served.forEach((found) => {
    const { skillId } = found.doc;
    const name = skillNameOf(skillId);
    if (!name) {
      logger.warn(
        `[mcp] the skill "${skillId}" gives no skill name a client takes: it is not served as an installed skill.`
      );
    } else if (byName.has(name)) {
      const first = byName.get(name);
      logger.warn(
        `[mcp] ${
          first ? `the skill "${first.doc.skillId}"` : 'the usage skill'
        } and the skill "${skillId}" both give the skill name "${name}": only the first is served as an installed skill.`
      );
    } else {
      byName.set(name, found);
    }
  });
  byName.delete(USAGE_NAME);
  return byName;
}

/**
 * The skill served under a name, read to be run, or null: only the skillIds
 * that give this name are read, and of two, the first stays, as in the list.
 */
async function installableSkill(name, { group, drafts }) {
  if (skillNameOf(name) !== name) return null;
  // A name holds letters, digits and hyphens: each hyphen was a hyphen, a dot
  // or an underscore of the skillId.
  const skillId = new RegExp(`^${name.split('-').join('[-._]')}$`);
  const served = await servedSkills(group, drafts, { content: true, skillId });
  return served.find(({ doc }) => skillNameOf(doc.skillId) === name) || null;
}

/**
 * The expertises each served skill consumes, among those the company may
 * read, in its order: read in one query for all of them.
 *
 * @returns {Promise<Function>} a served skill's consumed expertises
 */
async function consumedByEach(served, { group, drafts }) {
  const idsOf = ({ version }) => [
    ...new Set((version.consumedExpertiseIds || []).map(String)),
  ];
  const readable = await expertises.consumedExpertises(
    served.flatMap(idsOf),
    group,
    { content: true, drafts }
  );
  const byId = new Map(readable.map((found) => [found.doc.expertiseId, found]));
  return (found) =>
    idsOf(found)
      .map((id) => byId.get(id))
      .filter(Boolean);
}

// Where a skill finds an expertise it consumes: in its own directory.
const referenceOf = (expertiseId) => `references/${expertiseId}.md`;

/**
 * The files of a skill, by their path in its directory: its `SKILL.md`, and
 * each expertise it consumes that the company may read, as its resource
 * serves it.
 */
function filesOf(name, found, consumed, identity) {
  const body = asMarkdown(
    found,
    consumed.map(({ doc }) => doc.expertiseId),
    { reader: readerOf(identity), linkOf: referenceOf }
  );
  return {
    'SKILL.md': skillMarkdown(name, found.doc, body),
    ...Object.fromEntries(
      consumed.map((expertise) => [
        referenceOf(expertise.doc.expertiseId),
        expertises.asMarkdown(expertise),
      ])
    ),
  };
}

// A skill's entry, its files hashed by the SDK; null when it cannot be one.
async function entryOf(name, files) {
  try {
    return await skillEntry(name, files, { baseUri: BASE_URI });
  } catch (error) {
    logger.warn(
      `[mcp] the skill "${name}" cannot be served as an installed skill: ${error.message}`
    );
    return null;
  }
}

// The name and the path of a file the client asks for, or null when it is
// no file of this catalog.
function pathOf(uri) {
  if (!String(uri).startsWith(BASE_URI)) return null;
  const [name, ...rest] = uri.slice(BASE_URI.length).split('/');
  return rest.length ? { name, path: rest.join('/') } : null;
}

async function skillNamed(name, identity) {
  if (name === USAGE_NAME) return usageSkill();
  const found = await installableSkill(name, identity);
  if (!found) return null;
  const consumed = await readableConsumed(
    found,
    identity.group,
    identity.drafts,
    {
      content: true,
    }
  );
  const files = filesOf(name, found, consumed, identity);
  return { files, entry: await entryOf(name, files) };
}

const source = {
  list: withIdentity(async (identity) => {
    const { group, drafts } = identity;
    const served = await servedSkills(group, drafts, { content: true });
    const consumedBy = await consumedByEach(served, identity);
    const entries = await Promise.all(
      [...installableNames(served)].map(([name, found]) =>
        entryOf(name, filesOf(name, found, consumedBy(found), identity))
      )
    );
    return {
      skills: [(await usageSkill()).entry, ...entries.filter(Boolean)],
    };
  }),
  get: withIdentity(async (identity, uri) => {
    const asked = pathOf(uri);
    if (!asked || asked.path !== 'SKILL.md') return undefined;
    const skill = await skillNamed(asked.name, identity);
    return (skill && skill.entry) || undefined;
  }),
  read: withIdentity(async (identity, uri) => {
    const asked = pathOf(uri);
    const skill = asked && (await skillNamed(asked.name, identity));
    // Its own files only: a path every object inherits (`constructor`) is
    // no file of a skill.
    return skill && Object.hasOwn(skill.files, asked.path)
      ? { text: skill.files[asked.path], mimeType: MARKDOWN }
      : undefined;
  }),
  // The usage skill, for the clients without the Skills extension.
  listResources: withIdentity(async () => [USAGE_RESOURCE]),
};

/**
 * Serves the installed skills on a server built for one request.
 *
 * @param {import('@modelcontextprotocol/server').McpServer} server
 * @param {{ drafts?: boolean }} [identity] who the request comes from, as
 *   the endpoint resolved it: in the drafts mode, nothing is kept
 */
function registerInstalledSkills(server, identity) {
  // The lists change with the catalog: a client is told so (mcp-handler.js).
  server.server.registerCapabilities({
    prompts: { listChanged: true },
    resources: { listChanged: true },
  });
  new SkillsExtension({
    source,
    baseUri: BASE_URI,
    cacheHint: {
      ttlMs: identity && identity.drafts ? 0 : HOUR,
      cacheScope: 'private',
    },
    onWarning: ({ path, message }) =>
      logger.warn(`[mcp] installed skills: ${path}: ${message}`),
  }).attach(server);
}

module.exports = { registerInstalledSkills, skillNameOf };
