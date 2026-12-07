'use strict';

/**
 * What production answers a copy that follows it (ADR 0019), written and
 * read here only: production produces it, a copy reads it.
 *
 * Every item, archived ones included, with its state, its audience, its
 * served-to-assistants mark, its pitch, its active version, its open draft
 * and, from format 3 on, its past versions (ADR 0031): every version
 * published before the active one, so a copy compares two versions as
 * production does. Each version carries its sources and its author by name;
 * no owner, no account, and no retex: those stay on production. An item
 * holding no version has nothing to follow, and is left out.
 *
 * The answer has its own format number (`followFormat`), apart from the
 * skills export's file (ADR 0018). A copy reads its own format and the one
 * before it, so that a copy deployed ahead of production, as during a
 * walkthrough, still follows it; production's first answers, before the
 * format had its number, are no longer read. A format 2 answer is read by
 * its own format: the active version and the draft, without pitch, sources
 * nor author, and the copy keeps the past versions it holds.
 *
 * An item this copy cannot read is refused alone, with the field refused;
 * the others are followed. Only an answer whose envelope cannot be read is
 * refused whole.
 */

const { z } = require('zod');
const { MAX_PITCH_LENGTH } = require('../../../shared/ai-skill/constants.js');
const ERROR_CODES = require('../../constant/error-codes.js');
const { Audiences, AudienceValues } = require('../constant/skill-constants.js');
const {
  ITEMS_BY_FORMAT: FILE_ITEMS,
  SOURCE,
  misplacedPastVersion,
} = require('./skills-export.format.js');
const { MAX_SOURCES } = require('../models/version-source.rules.js');
const {
  identityOf,
  versionOfKind,
  pastVersionOfKind,
  everyItem,
  byId,
} = require('./skills-export.service.js');
const { findActiveVersion, openDraftOf } = require('./version-helpers.js');
const {
  pastVersionsOf,
  authorNames,
  authorOf,
} = require('./published-history.js');

const FOLLOW_FORMAT = 3;
const READABLE_FORMATS = [FOLLOW_FORMAT, FOLLOW_FORMAT - 1];

const KINDS = [
  { kind: 'expertise', list: 'expertises', idField: 'expertiseId' },
  { kind: 'skill', list: 'skills', idField: 'skillId' },
];

// An item as this format carries it. Strict: a key it does not know refuses
// the item rather than lose the field without saying so; a field added to
// what production answers changes FOLLOW_FORMAT.
// Bounded, like every list of an answer a copy reads.
const MAX_PAST_VERSIONS = 500;

// A version's sources strict too, where its format has any: an export
// drops a key it does not know, a copy refuses the item.
const withStrictSources = (version) =>
  version.shape.sources
    ? version.extend({
        sources: z.array(SOURCE.strict()).max(MAX_SOURCES).optional(),
      })
    : version;

// Format 3 on (ADR 0031): the item's pitch, and the versions published
// before the active one, without a skill's test cases.
const addedInFormat3 = (base) => ({
  pitch: z.string().max(MAX_PITCH_LENGTH).optional(),
  pastVersions: z
    .array(withStrictSources(base.shape.pastVersions.unwrap().element).strict())
    .max(MAX_PAST_VERSIONS)
    .optional(),
});

// Each format reads the items of the file format of its time: format 3
// those of file format 2, format 2 those of file format 1.
function itemSchema(kind, format) {
  const base = FILE_ITEMS[format - 1][kind];
  const version = withStrictSources(base.shape.version).strict();
  const item = base.extend({
    status: z.enum(['active', 'draft', 'archived']),
    audience: z.enum(AudienceValues),
    version: version.optional(),
    draft: version.optional(),
    ...(format >= 3 && addedInFormat3(base)),
  });
  return (kind === 'skill'
    ? item.extend({ servedToAssistants: z.boolean() })
    : item
  ).strict();
}
const ITEMS_BY_FORMAT = Object.fromEntries(
  READABLE_FORMATS.map((format) => [
    format,
    {
      expertise: itemSchema('expertise', format),
      skill: itemSchema('skill', format),
    },
  ])
);
const ITEMS = ITEMS_BY_FORMAT[FOLLOW_FORMAT];

const ENVELOPE = z
  .object({
    origin: z.string(),
    exportedAt: z.string(),
    exportedBy: z.string(),
    expertises: z.array(z.unknown()),
    skills: z.array(z.unknown()),
  })
  .passthrough();

// ─── Production's side ─────────────────────────────────────────────────────

/**
 * An item as production answers it, or null when it holds no version.
 *
 * @param {'skill'|'expertise'} kind
 * @param {Object} doc the stored item, lean
 * @param {Map<string, string>} [names] the names of the authors, by id
 * @returns {Object|null}
 */
function itemForCopies(kind, doc, names = new Map()) {
  const active = findActiveVersion(doc);
  const draft = openDraftOf(doc);
  if (!active && !draft) return null;
  const versionFor = (version, of = versionOfKind) => ({
    ...of(kind, version),
    ...authorOf(version, names),
  });
  const item = {
    ...identityOf(kind, doc),
    status: String(doc.status).toLowerCase(),
    audience: doc.audience || Audiences.PLATFORM,
  };
  item.pitch = doc.pitch || '';
  if (kind === 'skill') item.servedToAssistants = !!doc.servedToAssistants;
  if (active) item.version = versionFor(active);
  if (draft) item.draft = versionFor(draft);
  item.pastVersions = pastVersionsOf(doc, active).map((version) =>
    versionFor(version, pastVersionOfKind)
  );
  return item;
}

async function itemsForCopies(kind, idField) {
  const docs = await everyItem(kind);
  const names = await authorNames(docs);
  return docs
    .map((doc) => itemForCopies(kind, doc, names))
    .filter(Boolean)
    .sort(byId(idField));
}

/**
 * Everything production holds, as a copy follows it: the read route's
 * answer to a read token.
 *
 * @param {Object} [context]
 * @param {string} [context.origin] the instance answering
 * @param {string} [context.by] who reads it: the read token's name
 * @returns {Promise<Object>}
 */
async function exportForCopies({ origin = '', by = '' } = {}) {
  return {
    followFormat: FOLLOW_FORMAT,
    origin,
    exportedAt: new Date().toISOString(),
    exportedBy: by,
    expertises: await itemsForCopies('expertise', 'expertiseId'),
    skills: await itemsForCopies('skill', 'skillId'),
  };
}

// ─── The copy's side ───────────────────────────────────────────────────────

// An answer this copy cannot read at all, in a word the page translates
// (`reason`), a code, and a sentence for the logs (`message`).
const unreadable = (message) =>
  Object.assign(new Error(message), {
    reason: 'unreadable',
    code: ERROR_CODES.SKILLS_FOLLOW_UNREADABLE,
  });

// Reads the items of one list, each on its own: an item refused is said,
// with the field refused, and the others go on.
function readItems({ kind, list, idField }, raws, { format, rejected }) {
  const seen = new Set();
  const read = [];
  raws.forEach((raw, index) => {
    const id = raw && typeof raw[idField] === 'string' ? raw[idField] : null;
    const refuse = (path) =>
      rejected.push({
        kind,
        id,
        code: ERROR_CODES.SKILLS_FOLLOW_ITEM_UNREADABLE,
        field: [list, index, ...path].join('.'),
      });
    const parsed = ITEMS_BY_FORMAT[format][kind].safeParse(raw);
    const misplaced = parsed.success && misplacedPastVersion(parsed.data);
    if (!parsed.success) {
      refuse(parsed.error.issues[0].path);
    } else if (misplaced) {
      refuse(['pastVersions', misplaced.index]);
    } else if (seen.has(id)) {
      refuse([idField]);
    } else {
      seen.add(id);
      read.push(parsed.data);
    }
  });
  return read;
}

/**
 * Production's answer, read: its envelope whole, its items one by one.
 *
 * @param {Object} json production's answer
 * @returns {{ origin: string, exportedAt: string, exportedBy: string,
 *   expertises: Object[], skills: Object[], rejected: Object[] }} the items
 *   this copy reads, and those it refuses (`{ kind, id, code, field }`)
 * @throws {Error} with `reason` and `code`, when the answer cannot be read
 */
function readProductionAnswer(json) {
  const format = json && json.followFormat;
  if (!READABLE_FORMATS.includes(format)) {
    throw unreadable(
      `Production answered an unknown format (${format}); this copy reads formats ${READABLE_FORMATS.join(
        ' and '
      )}.`
    );
  }
  const envelope = ENVELOPE.safeParse(json);
  if (!envelope.success) {
    const [issue] = envelope.error.issues;
    throw unreadable(
      `Production answered something this copy cannot read: ${issue.path.join(
        '.'
      )} ${issue.message}`
    );
  }
  const { origin, exportedAt, exportedBy } = envelope.data;
  const rejected = [];
  const answer = { origin, exportedAt, exportedBy, rejected };
  KINDS.forEach((kind) => {
    answer[kind.list] = readItems(kind, envelope.data[kind.list], {
      format,
      rejected,
    });
  });
  return answer;
}

module.exports = {
  FOLLOW_FORMAT,
  READABLE_FORMATS,
  ITEMS,
  KINDS,
  itemForCopies,
  exportForCopies,
  readProductionAnswer,
};
