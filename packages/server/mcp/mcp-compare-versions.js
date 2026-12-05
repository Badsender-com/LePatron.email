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
const { versionLabel } = require('../ai-skill/services/version-helpers.js');
const { releaseNoteOf } = require('../ai-skill/services/release-texts.js');
const {
  withIdentity,
  success,
  failure,
  isConsultant,
} = require('./mcp-identity.js');
const { REFUSAL_CODES } = require('./mcp-refusal-codes.js');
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
const {
  contractDifference,
  CONTRACT,
} = require('./mcp-contract-difference.js');

const NOT_FOUND =
  'Not found: no such skill, expertise or version, or this user may not read it.';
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
// A text's title, which repeats the item's: no difference worth telling.
const TITLE = /^#\s/;
const NOT_FORWARD =
  'from comes after to: compare_versions reads a change forward, from the older version to the newer. Swap them.';

// The order of two version numbers, as numbers: 1.10 comes after 1.9.
const numbersOf = (label) => label.split('.').map(Number);
function isAfter(from, to) {
  const [fromMajor, fromMinor] = numbersOf(from);
  const [toMajor, toMinor] = numbersOf(to);
  return fromMajor > toMajor || (fromMajor === toMajor && fromMinor > toMinor);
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
 * text's `#` title is left out: it repeats the item's.
 */
function sectionsOf(text) {
  const sections = new Map([['', []]]);
  let current = '';
  String(text)
    .split('\n')
    .forEach((line) => {
      const heading = line.match(HEADING);
      if (heading) {
        current = heading[1].trim();
        if (!sections.has(current)) sections.set(current, []);
        return;
      }
      if (line.trim() && !TITLE.test(line)) {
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
 * are left out.
 */
function sectionDifference(fromText, toText) {
  const before = sectionsOf(fromText);
  const after = sectionsOf(toText);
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
  const { label: from, refusal } = await resolvedFrom(identity, args);
  if (refusal) return refusal;
  const toLabel = to === ACTIVE ? await activeLabelOf(kind, id, identity) : to;
  const [older, newer] = await Promise.all([
    versionByNumber(kind, id, from, identity),
    toLabel && versionByNumber(kind, id, toLabel, identity),
  ]);
  if (!older || !newer) {
    return notFound(identity, { kind, id, from, to }, [older, newer]);
  }
  if (isAfter(from, versionLabel(newer.version))) {
    return failure(REFUSAL_CODES.NOT_FORWARD, NOT_FORWARD);
  }
  const between = await versionsBetween(kind, id, older.version, newer.version);
  const contract =
    kind === 'skill' &&
    (await contractDifference(id, older.version, newer.version));
  return success({
    kind,
    id,
    from: dated(older),
    to: dated(newer),
    sections: sectionDifference(
      textOf(kind, older.version),
      textOf(kind, newer.version)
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
  id: z
    .string()
    .max(200)
    .describe('The expertiseId or the skillId, without its kind.'),
  from: VERSION.describe(
    'The version to compare from, such as 1.1, or active: not later than to, never draft.'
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
    "For a feature skill: what changed in its skill contract, each part left out when unchanged. The input template's lines gained and lost; the input and output schemas, whether this instance's code declares each, and the fields gained, lost, turned required or optional; the model parameters; the test cases added, removed or changed by name, duplicateNames listing names two cases share, matched in order; the nature."
  ),
});

function registerCompareVersions(server) {
  server.registerTool(
    'compare_versions',
    {
      title: 'Compare two versions',
      description:
        'Compares two published versions of a skill or an expertise, a feature skill included, or its active version with its open draft before publishing it (from: active, to: draft), for whoever manages the platform: the sections added, removed or changed, each with the lines gained and lost, and the release note of every version after the first up to the second, in order. Unchanged sections are left out. Summarise the difference for the user from it; the texts are in French.',
      inputSchema: INPUT,
      outputSchema: OUTPUT,
      annotations: READ_ONLY,
    },
    withIdentity(compareVersions)
  );
}

module.exports = { registerCompareVersions, sectionDifference };
