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
const { withoutTitle } = require('./mcp-own-title.js');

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

/**
 * What a skill's text is read for (ADR 0037): to run it, as an assistant is
 * served it, or to change it, a feature skill read by whoever manages the
 * platform, which no assistant runs. Chosen in one place
 * (mcp-catalog-text.js).
 */
const PURPOSES = Object.freeze({ RUN: 'run', CHANGE: 'change' });

// What a feature skill read to change it says of its expertises: the feature
// gives them, nothing is run here.
const FEATURE_EXPERTISES =
  'The feature that calls this skill gives the expertises it applies itself, in input.expertise.';

// What a prompt says of the expertises it attaches, after this text.
const ATTACHED =
  'Each is attached to this prompt, after this text, at the address below.';

// A task skill's procedure; a feature skill's instructions, with the template
// the prompt filled with the user's input when it is one, and where its
// expertises come from: found by the assistant that runs it, given by the
// feature that calls it.
function bodyOf(version, filled, purpose) {
  if (isTask(version)) return version.procedure;
  const expertiseLine =
    purpose === PURPOSES.CHANGE ? FEATURE_EXPERTISES : EXPERTISE_NOTICE;
  return [
    version.systemPrompt,
    version.skillBody,
    filled,
    usesExpertise(version) && expertiseLine,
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

// What an assistant reads of a skill: a task skill's procedure and the
// expertises it consumes, a feature skill's instructions, framed (ADR 0034):
// its pitch first, the language it is written in, its skillId and version,
// and the retex it should report. The same in its MCP prompt, which only the
// user chooses, its resource, which lets the assistant pick a skill itself,
// and an installed skill, listed to its model. It lists only the consumed
// expertises the company may read, each where the reader finds it
// (`linkOf`): a prompt attaches them (`attached`), and fills a feature
// skill's template with the user's input (`filled`). A retex is reported on
// the version the user runs: never on a previous version (`previous`), nor
// on a skill read to change it (`purpose`).
function asMarkdown(found, readableIds = [], options = {}) {
  const {
    reader = {},
    linkOf = expertises.uriOf,
    previous = false,
    purpose = PURPOSES.RUN,
    attached = false,
    filled,
  } = options;
  const asksRetex = purpose === PURPOSES.RUN && !previous;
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
    withoutTitle(bodyOf(version, filled, purpose), doc.title),
    ...consumedSection(readableIds, linkOf, attached),
    ...sourcesSection(version),
    ...(asksRetex ? ['', '---', '', RETEX_RULE] : []),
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
 * @param {{ reader?: Object, linkOf?: Function, previous?: boolean, purpose?: string }} [options]
 *   who reads it (`readerOf`), where each expertise is found, whether it is a
 *   previous version, and what it is read for (`PURPOSES`), as `asMarkdown`
 *   takes them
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
  PURPOSES,
};
