'use strict';

const { isConsultant } = require('./mcp-identity.js');
const {
  isTask,
  usesExpertise,
  EXPERTISE_NOTICE,
} = require('./mcp-skill-catalog.js');
const expertises = require('./mcp-expertises.js');
const { draftNotice } = require('./mcp-drafts.js');
const { sourcesSection } = require('./mcp-sources.js');
const { versionLine } = require('./mcp-catalog-dates.js');
const { LANGUAGE_RULE, RETEX_RULE } = require('./mcp-guidance.js');

// Where an assistant learns what changed: list_changes for everyone, the
// difference between two versions for whoever may read them (ADR 0031).
function changesLine(reader) {
  return reader.consultant
    ? 'What changed: list_changes; the difference between two versions: compare_versions.'
    : 'What changed: list_changes.';
}

/**
 * Who reads a skill, for what its text points to: a consultant may compare
 * two versions (ADR 0031).
 *
 * @param {{ user: Object }} identity
 * @returns {{ consultant: boolean }}
 */
const readerOf = ({ user }) => ({ consultant: isConsultant(user) });

// What a prompt says of the expertises it attaches, after this text.
const ATTACHED =
  'Each is attached to this prompt, after this text, at the address below.';

// A task skill's procedure; a feature skill's instructions, with the template
// the prompt filled with the user's input when it is one.
function bodyOf(version, filled) {
  if (isTask(version)) return version.procedure;
  return [
    version.systemPrompt,
    version.skillBody,
    filled,
    usesExpertise(version) && EXPERTISE_NOTICE,
  ]
    .filter(Boolean)
    .join('\n\n');
}

// The expertises a task skill reads first, each where the reader finds it.
function consumedSection(readableIds, linkOf, attached) {
  if (!readableIds.length) return [];
  return [
    '',
    '## Expertises to read first, in this order',
    '',
    ...(attached ? [ATTACHED, ''] : []),
    ...readableIds.map((id) => `- ${linkOf(id)}`),
  ];
}

// A text that opens on the item's own title, which the frame already gives:
// told once.
function withoutTitle(text, title) {
  const [first, ...rest] = String(text || '').split('\n');
  if (first.trim() !== `# ${title}`.trim()) return text;
  return rest.join('\n').replace(/^\s*\n/, '');
}

// What an assistant reads of a skill: a task skill's procedure and the
// expertises it consumes, a feature skill's instructions, framed (ADR 0034):
// its pitch first, the language it is written in, its skillId and version,
// and the retex it should report. The same in its MCP prompt, which only the
// user chooses, its resource, which lets the assistant pick a skill itself,
// and an installed skill, listed to its model. It lists only the consumed
// expertises the company may read, each where the reader finds it
// (`linkOf`): a prompt attaches them (`attached`), and fills a feature
// skill's template with the user's input (`filled`).
function asMarkdown(found, readableIds = [], options = {}) {
  const {
    reader = {},
    linkOf = expertises.uriOf,
    previous = false,
    attached = false,
    filled,
  } = options;
  const { doc, version } = found;
  const notice = draftNotice(found);
  return [
    ...(doc.pitch ? [doc.pitch, ''] : []),
    `# ${doc.title}`,
    '',
    LANGUAGE_RULE,
    '',
    `Skill \`${doc.skillId}\`. ${versionLine(
      version,
      found.draft
    )} ${changesLine(reader)}`,
    '',
    ...(notice ? [notice, ''] : []),
    withoutTitle(bodyOf(version, filled), doc.title),
    ...consumedSection(readableIds, linkOf, attached),
    ...sourcesSection(version),
    // A retex is reported on the version the user runs, never a previous one.
    ...(previous ? [] : ['', '---', '', RETEX_RULE]),
  ].join('\n');
}

/**
 * The expertises a skill's version consumes, among those the company may
 * read, in its order.
 */
async function readableConsumed(found, group, drafts = false, options = {}) {
  return expertises.consumedExpertises(
    found.version.consumedExpertiseIds,
    group,
    { drafts, ...options }
  );
}

/**
 * A skill at the version found, as Markdown, with the expertises to read
 * first among those the company may read.
 *
 * @param {Object} found the skill and its version
 * @param {Object} group the company that reads it
 * @param {boolean} [drafts]
 * @param {{ reader?: Object, linkOf?: Function, previous?: boolean }} [options]
 *   who reads it (`readerOf`), where each expertise is found, and whether it
 *   is a previous version, which asks for no retex
 */
async function skillTextOf(found, group, drafts = false, options = {}) {
  const readable = await readableConsumed(found, group, drafts);
  const readableIds = readable.map(({ doc }) => doc.expertiseId);
  return asMarkdown(found, readableIds, options);
}

module.exports = {
  skillTextOf,
  readableConsumed,
  readerOf,
  asMarkdown,
  ATTACHED,
};
