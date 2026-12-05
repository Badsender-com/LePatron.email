'use strict';

/**
 * `compare_versions` (ADR 0031, epic #1662): the difference between two
 * versions of a skill or an expertise, cut by section, with the release note
 * of each version between the two. For whoever manages the platform, who has
 * the skills and expertises in charge, through any connection: no one else
 * sees the tool, and each call checks again. The answer is data a client can
 * show as it is; the server runs no model.
 */

const { z } = require('zod');
const {
  versionLabel,
  parseVersionParam,
} = require('../ai-skill/services/version-helpers.js');
const { releaseNoteOf } = require('../ai-skill/services/release-texts.js');
const { withIdentity, success, isConsultant } = require('./mcp-identity.js');
const { REFUSAL_CODES, failure } = require('./mcp-refusal-codes.js');
const { publishedAtOf } = require('./mcp-catalog-dates.js');
const { isTask } = require('./mcp-skill-catalog.js');
const {
  versionByNumber,
  versionsBetween,
  publishedLabelsOf,
  VERSION_PATTERN,
} = require('./mcp-previous-versions.js');
const { READ_ONLY } = require('./mcp-tool-grammar.js');
const { withoutTitle } = require('./mcp-own-title.js');
const { ID } = require('./mcp-authoring.schemas.js');

const NOT_FOUND =
  'Not found: no such skill, expertise or version, or this user may not read it.';
const NOT_BEFORE =
  'from must be an earlier version than to: compare 1.1 to 2.1, not 2.1 to 1.1 nor a version to itself.';

// Which of the two is missing, and what there is instead.
async function notFound(identity, { kind, id, from, to }, found) {
  const labels = await publishedLabelsOf(
    kind,
    id,
    identity.group,
    identity.user
  );
  if (!labels) {
    return failure(
      REFUSAL_CODES.NOT_FOUND,
      `Not found: no ${kind} ${id} this user may read; find_skills, find_applicable_expertises or search give the ids.`
    );
  }
  const missing = [from, to].filter((label, i) => !found[i]).join(' and ');
  return failure(
    REFUSAL_CODES.NOT_FOUND,
    `Not found: no published version ${missing} of the ${kind} ${id}; its published versions: ${
      labels.join(', ') || 'none'
    }. A draft is never compared.`
  );
}

const HEADING = /^##\s+(.*)$/;

// Whether a version number comes before another: 1.10 after 1.9.
function isBefore(from, to) {
  const older = parseVersionParam(from);
  const newer = parseVersionParam(to);
  return (
    older.major < newer.major ||
    (older.major === newer.major && older.minor < newer.minor)
  );
}

// The text a version is written in: an expertise's body, a task skill's
// procedure, a feature skill's instructions.
function textOf(kind, version) {
  if (kind === 'expertise') return version.body || '';
  if (isTask(version)) return version.procedure || '';
  return [version.systemPrompt, version.skillBody].filter(Boolean).join('\n\n');
}

/**
 * The sections of a Markdown text, by their `##` heading, in order. The
 * title it opens on, when it is the item's, is left out: it repeats it.
 */
function sectionsOf(text, title) {
  const sections = new Map([['', []]]);
  let current = '';
  String(withoutTitle(text, title))
    .split('\n')
    .forEach((line) => {
      const heading = line.match(HEADING);
      if (heading) {
        current = heading[1].trim();
        if (!sections.has(current)) sections.set(current, []);
        return;
      }
      if (line.trim()) {
        sections.get(current).push(line.trim());
      }
    });
  if (!sections.get('').length) sections.delete('');
  return sections;
}

const missingFrom = (lines, others) => {
  const left = new Set(others);
  return lines.filter((line) => !left.has(line));
};

/**
 * What changed between two texts, section by section: those added, removed,
 * or whose lines changed, with the lines gained and lost. Unchanged sections
 * are left out. The item's title is no difference worth telling.
 */
function sectionDifference(fromText, toText, title) {
  const before = sectionsOf(fromText, title);
  const after = sectionsOf(toText, title);
  const titles = [
    ...after.keys(),
    ...[...before.keys()].filter((title) => !after.has(title)),
  ];
  return titles
    .map((title) => {
      const lost = missingFrom(before.get(title) || [], after.get(title) || []);
      const gained = missingFrom(
        after.get(title) || [],
        before.get(title) || []
      );
      let change = 'changed';
      if (!before.has(title)) change = 'added';
      else if (!after.has(title)) change = 'removed';
      return { title, change, gained, lost };
    })
    .filter(({ gained, lost }) => gained.length || lost.length);
}

const dated = ({ version }) => ({
  version: versionLabel(version),
  publishedAt: publishedAtOf(version),
});

async function compareVersions(identity, { kind, id, from, to }) {
  if (!isConsultant(identity.user))
    return failure(REFUSAL_CODES.NOT_FOUND, NOT_FOUND);
  if (!isBefore(from, to))
    return failure(REFUSAL_CODES.NOT_FORWARD, NOT_BEFORE);
  const [older, newer] = await Promise.all([
    versionByNumber(kind, id, from, identity),
    versionByNumber(kind, id, to, identity),
  ]);
  if (!older || !newer) {
    return notFound(identity, { kind, id, from, to }, [older, newer]);
  }
  const between = await versionsBetween(kind, id, older.version, newer.version);
  return success({
    kind,
    id,
    from: dated(older),
    to: dated(newer),
    sections: sectionDifference(
      textOf(kind, older.version),
      textOf(kind, newer.version),
      newer.doc.title
    ),
    releaseNotes: between.map((version) => ({
      version: versionLabel(version),
      releaseNotes: releaseNoteOf(version),
    })),
  });
}

const VERSION = z
  .string()
  .regex(VERSION_PATTERN)
  .describe('A version number, such as 2.1.');
const INPUT = z.object({
  kind: z
    .enum(['expertise', 'skill'])
    .describe('What the id names: expertise or skill.'),
  id: ID.describe('The expertiseId or the skillId, without its kind.'),
  from: VERSION.describe(
    'The version to compare from, such as 1.1: earlier than to.'
  ),
  to: VERSION.describe('The version to compare to, such as 2.1.'),
});
const DATED = z.object({
  version: z.string(),
  publishedAt: z.string().nullable(),
});
const OUTPUT = z.object({
  kind: z.enum(['expertise', 'skill']),
  id: z.string(),
  from: DATED,
  to: DATED,
  sections: z.array(
    z.object({
      title: z
        .string()
        .describe(
          'The heading of the section; empty for what comes before the first one.'
        ),
      change: z.enum(['added', 'removed', 'changed']),
      gained: z.array(z.string()),
      lost: z.array(z.string()),
    })
  ),
  releaseNotes: z.array(
    z.object({ version: z.string(), releaseNotes: z.string().nullable() })
  ),
});

function registerCompareVersions(server) {
  server.registerTool(
    'compare_versions',
    {
      title: 'Compare two versions',
      description:
        'Compares two published versions of a skill or an expertise, for whoever manages the platform: the sections added, removed or changed, each with the lines gained and lost, and the release note of every version after the first up to the second, in order. Unchanged sections are left out. The comparison is per section and by lines: a line moved inside its section or written twice is not shown, and two sections with the same title are compared as one. from must come before to. Summarise the difference for the user from it; the texts are in French.',
      inputSchema: INPUT,
      outputSchema: OUTPUT,
      annotations: READ_ONLY,
    },
    withIdentity(compareVersions)
  );
}

module.exports = { registerCompareVersions, sectionDifference };
