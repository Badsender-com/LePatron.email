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

// The lines that frame a skill for an assistant (ADR 0034), around what it
// says: the same in its resource and as an installed skill.
const IN_FRENCH =
  "This skill is written in French: apply it as it is, and answer in the user's language, translating what you quote from it.";
// What a feature skill read to change it says of its expertises (ADR 0037):
// the feature gives them, nothing is run here.
const FEATURE_EXPERTISES =
  'The feature gives the expertises it applies itself, in input.expertise.';
const RETEX_FOOTER =
  'When the user decides otherwise than this skill recommends, or brings what it lacks, report it with report_retex: a divergence on its passage, or a complement.';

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

// What an assistant reads of a skill: a task skill's procedure and the
// expertises it consumes, a feature skill's instructions, framed (ADR 0034):
// its pitch first, the language it is written in, its skillId and version,
// and the retex it should report. An MCP prompt is only chosen by the user; a
// resource lets the assistant pick a skill itself; an installed skill is
// listed to its model. It lists only the consumed expertises the company may
// read, as the prompt does, each where the reader finds it (`linkOf`).
// A text that opens on the item's own title, which the frame already gives:
// told once.
function withoutTitle(text, title) {
  const [first, ...rest] = String(text || '').split('\n');
  if (first.trim() !== `# ${title}`.trim()) return text;
  return rest.join('\n').replace(/^\s*\n/, '');
}

function asMarkdown(found, readableIds = [], options = {}) {
  const { reader = {}, linkOf = expertises.uriOf, managed = false } = options;
  const { doc, version } = found;
  const notice = draftNotice(found);
  const body = isTask(version)
    ? version.procedure
    : [
        version.systemPrompt,
        version.skillBody,
        usesExpertise(version) &&
          (managed ? FEATURE_EXPERTISES : EXPERTISE_NOTICE),
      ]
        .filter(Boolean)
        .join('\n\n');
  const consumed = readableIds.map((id) => `- ${linkOf(id)}`);
  return [
    ...(doc.pitch ? [doc.pitch, ''] : []),
    `# ${doc.title}`,
    '',
    IN_FRENCH,
    '',
    `Skill \`${doc.skillId}\`. ${versionLine(
      version,
      found.draft
    )} ${changesLine(reader)}`,
    '',
    ...(notice ? [notice, ''] : []),
    withoutTitle(body, doc.title),
    ...(consumed.length
      ? ['', '## Expertises to read first, in this order', '', ...consumed]
      : []),
    ...sourcesSection(version),
    // Read to change it, never run: no retex to report on it (ADR 0037).
    ...(managed ? [] : ['', '---', '', RETEX_FOOTER]),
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
 * @param {{ reader?: Object, linkOf?: Function }} [options] who reads it
 *   (`readerOf`), and where each expertise is found
 */
async function skillTextOf(found, group, drafts = false, options = {}) {
  const readable = await readableConsumed(found, group, drafts);
  const readableIds = readable.map(({ doc }) => doc.expertiseId);
  return asMarkdown(found, readableIds, options);
}

module.exports = { skillTextOf, readableConsumed, readerOf, asMarkdown };
