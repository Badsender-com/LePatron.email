'use strict';

/**
 * `compare_versions` (ADR 0031, epic #1662): the difference between two
 * versions of a skill or an expertise, cut by section, with the release note
 * of each version between the two, or between the active version and the
 * open draft (ADR 0037), a feature skill's too. For whoever manages the
 * platform, who has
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
  activeLabelOf,
  openDraft,
  VERSION_PATTERN,
  DRAFT,
} = require('./mcp-previous-versions.js');
const { READ_ONLY } = require('./mcp-tool-grammar.js');
const { withoutTitle } = require('./mcp-own-title.js');
const { ID } = require('./mcp-authoring.schemas.js');
const {
  contractDifference,
  CONTRACT,
} = require('./mcp-contract-difference.js');

// Read to be managed (ADR 0037): every feature skill, and the open draft.
const MANAGED = { managed: true };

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
    }. The open draft is compared as to: draft.`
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

const dated = ({ version, draft }) => ({
  version: versionLabel(version),
  publishedAt: draft ? null : publishedAtOf(version),
  ...(draft && { draft: true }),
});

const ACTIVE = 'active';
const DRAFT_FIRST = `from is never ${DRAFT}: the draft is always the newest version, compare it as to.`;
const neverPublished = (kind, id) =>
  `The ${kind} ${id} has no active version: it was never published, so its draft has nothing to be compared with. Read it with fetch and version draft.`;

// The number `active` names, or a refusal when there is none.
async function resolvedFrom(identity, { kind, id, from }) {
  if (from === DRAFT) {
    return { refusal: failure(REFUSAL_CODES.INVALID_ARGUMENTS, DRAFT_FIRST) };
  }
  if (from !== ACTIVE) return { label: from };
  const label = await activeLabelOf(kind, id, identity);
  if (label) return { label };
  if (await openDraft(kind, id, identity)) {
    return {
      refusal: failure(REFUSAL_CODES.NOT_FOUND, neverPublished(kind, id)),
    };
  }
  return {
    refusal: await notFound(identity, { kind, id, from, to: from }, []),
  };
}

async function compareVersions(identity, args) {
  const { kind, id, to } = args;
  if (!isConsultant(identity.user))
    return failure(REFUSAL_CODES.NOT_FOUND, NOT_FOUND);
  // Two numbers are put in order before anything is read.
  const named = [ACTIVE, DRAFT];
  if (
    !named.includes(args.from) &&
    !named.includes(to) &&
    !isBefore(args.from, to)
  ) {
    return failure(REFUSAL_CODES.NOT_FORWARD, NOT_BEFORE);
  }
  const { label: from, refusal } = await resolvedFrom(identity, args);
  if (refusal) return refusal;
  const toLabel = to === ACTIVE ? await activeLabelOf(kind, id, identity) : to;
  const [older, newer] = await Promise.all([
    versionByNumber(kind, id, from, identity, MANAGED),
    toLabel && versionByNumber(kind, id, toLabel, identity, MANAGED),
  ]);
  if (!older || !newer) {
    return notFound(identity, { kind, id, from, to }, [older, newer]);
  }
  if (!isBefore(from, versionLabel(newer.version))) {
    return failure(REFUSAL_CODES.NOT_FORWARD, NOT_BEFORE);
  }
  const between = await versionsBetween(kind, id, older.version, newer.version);
  const contract =
    kind === 'skill' &&
    (await contractDifference(
      id,
      older.version,
      newer.version,
      identity.group
    ));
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
    ...(contract && { contract }),
  });
}

// A number, or what names the active version or the open draft.
const NAMED_VERSION = new RegExp(
  `^(${VERSION_PATTERN.source.slice(1, -1)}|${ACTIVE}|${DRAFT})$`
);
const VERSION = z
  .string()
  .regex(NAMED_VERSION)
  .describe('A version number, such as 2.1, active or draft.');
const INPUT = z.object({
  kind: z
    .enum(['expertise', 'skill'])
    .describe('What the id names: expertise or skill.'),
  id: ID.describe('The expertiseId or the skillId, without its kind.'),
  from: VERSION.describe(
    'The version to compare from, such as 1.1, or active: earlier than to, never draft.'
  ),
  to: VERSION.describe(
    'The version to compare to, such as 2.1, active, or draft for the open draft before it is published.'
  ),
});
const DATED = z.object({
  version: z.string(),
  publishedAt: z.string().nullable(),
  draft: z
    .boolean()
    .optional()
    .describe('true for the open draft, never published.'),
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
  contract: CONTRACT.optional().describe(
    "For a feature skill: what changed in its skill contract, each part left out when unchanged. The input template's lines gained and lost; the input and output schemas, whether this instance's code declares each, and the fields gained, lost, turned required or optional; the model parameters; the test cases added, removed or changed by name, duplicateNames listing names two cases share, matched in order, compared through a connection to the platform company only and left out when a version was received without them; undeclaredFields, the fields the newer template cites that this instance's code does not declare, which publishing refuses; the nature."
  ),
});

function registerCompareVersions(server) {
  server.registerTool(
    'compare_versions',
    {
      title: 'Compare two versions',
      description:
        'Compares two published versions of a skill or an expertise, a feature skill included, or its active version with its open draft before publishing it (from: active, to: draft), for whoever manages the platform: the sections added, removed or changed, each with the lines gained and lost, and the release note of every version after the first up to the second, in order. Unchanged sections are left out. The comparison is per section and by lines: a line moved inside its section or written twice is not shown, and two sections with the same title are compared as one. from must come before to. Summarise the difference for the user from it; the texts are in French.',
      inputSchema: INPUT,
      outputSchema: OUTPUT,
      annotations: READ_ONLY,
    },
    withIdentity(compareVersions)
  );
}

module.exports = { registerCompareVersions, sectionDifference };
