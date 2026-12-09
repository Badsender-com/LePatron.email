'use strict';

/**
 * The format of a skills export (ADR 0018): what a file may hold, typed, and
 * how it is read. Format 2 carries an item's pitch and its past versions,
 * each version with its sources and its author by name (ADR 0031); this
 * instance reads format 1 still, an older one refuses format 2.
 */

const createError = require('http-errors');
const { z } = require('zod');
const ERROR_CODES = require('../../constant/error-codes.js');
const {
  SkillNatureValues,
  SkillCategoryValues,
  SkillIdRegex,
  MaxConsumedExpertises,
  MaxSkillIdLength,
} = require('../constant/skill-constants.js');
const { TEST_CASE } = require('./test-cases.js');
const { MAX_PITCH_LENGTH } = require('../../../shared/ai-skill/constants.js');
const {
  MAX_SOURCES,
  MAX_SOURCE_URL_LENGTH,
  MAX_SOURCE_TEXT_LENGTH,
  MAX_SOURCE_DATE_LENGTH,
  isWebLink,
  isOneLine,
} = require('../models/version-source.rules.js');

const FORMAT = 2;
const READABLE_FORMATS = [FORMAT, FORMAT - 1];

// What a file may hold, typed, so a wrong file is refused whole before the
// preview rather than failing item by item at the import (ADR 0018). Keys
// this format does not know are dropped: a field added to what a file
// carries changes FORMAT, so an older instance refuses the file rather than
// lose the field.
const id = z.string().max(MaxSkillIdLength).regex(SkillIdRegex);
const strings = z.array(z.string());
// Bounded, like every list a file holds.
const MAX_HISTORY = 500;
// What the model takes of a source (version-source.rules.js), so a file the
// import would fail on is refused whole.
const notAllowed = { params: { reason: 'not_allowed' } };
const sourceName = z
  .string()
  .max(MAX_SOURCE_TEXT_LENGTH)
  .refine(isOneLine, notAllowed)
  .optional();
const SOURCE = z.object({
  url: z.string().max(MAX_SOURCE_URL_LENGTH).refine(isWebLink, notAllowed),
  title: sourceName,
  author: sourceName,
  date: z.string().max(MAX_SOURCE_DATE_LENGTH).optional(),
  isReference: z.boolean().optional(),
});
const version = (content) =>
  z.object({
    major: z.number().int().min(1),
    minor: z.number().int().min(0),
    changelog: z.string().optional(),
    releaseNotes: z.string().optional(),
    sources: z.array(SOURCE).max(MAX_SOURCES).optional(),
    // Who wrote it, by name: never an account (ADR 0031).
    authorName: z.string().optional(),
    ...content,
  });
// A previous version, as a version without a skill's test cases, which
// only the active version carries (ADR 0031).
const pastVersionOf = (versionSchema) =>
  versionSchema.shape.testCases
    ? versionSchema.omit({ testCases: true })
    : versionSchema;
// What every item adds to what it is (ADR 0031): its pitch, and the
// versions published before its active one.
const withPastVersions = (item) =>
  item.extend({
    pitch: z.string().max(MAX_PITCH_LENGTH).optional(),
    pastVersions: z
      .array(pastVersionOf(item.shape.version))
      .max(MAX_HISTORY)
      .optional(),
  });
const EXPERTISE_FIELDS = z.object({
  expertiseId: id,
  title: z.string().min(1),
  description: z.string().optional(),
  category: z.enum(SkillCategoryValues),
  scope: strings.optional(),
  isTransversal: z.boolean().optional(),
  appliesToEmailTypes: strings.optional(),
  appliesToLanguages: strings.optional(),
  version: version({
    body: z.string().optional(),
    examplesGood: strings.optional(),
    examplesBad: strings.optional(),
  }),
});
const SKILL_FIELDS = z.object({
  skillId: id,
  title: z.string().min(1),
  description: z.string().optional(),
  category: z.enum(SkillCategoryValues),
  version: version({
    // The version's, as every content of it (ADR 0013).
    nature: z.enum(SkillNatureValues),
    systemPrompt: z.string().optional(),
    skillBody: z.string().optional(),
    inputTemplate: z.string().optional(),
    inputSchemaId: z.string().optional(),
    outputSchemaId: z.string().optional(),
    modelHints: z
      .object({
        temperature: z.number().optional(),
        maxTokens: z.number().optional(),
        topP: z.number().optional(),
        reasoningEffort: z
          .enum(['minimal', 'low', 'medium', 'high'])
          .optional(),
      })
      .optional(),
    testCases: z.array(TEST_CASE).optional(),
    procedure: z.string().optional(),
    // As the back office saves them: each named once, a bounded list.
    consumedExpertiseIds: z
      .array(id)
      .max(MaxConsumedExpertises)
      .refine((ids) => new Set(ids).size === ids.length, {
        params: { reason: 'duplicate' },
      })
      .optional(),
  }),
});
const EXPERTISE = withPastVersions(EXPERTISE_FIELDS);
const SKILL = withPastVersions(SKILL_FIELDS);
// Format 1, before ADR 0031: no pitch, no previous version, a version
// without its sources nor its author's name. A file is read by its own
// format (ADR 0018): the fields of a later one are left out.
const asFormatOne = (item) =>
  item.extend({
    version: item.shape.version.omit({ sources: true, authorName: true }),
  });
const ITEMS_BY_FORMAT = {
  1: {
    expertise: asFormatOne(EXPERTISE_FIELDS),
    skill: asFormatOne(SKILL_FIELDS),
  },
  2: { expertise: EXPERTISE, skill: SKILL },
};
// An item twice would be previewed twice, and its second import would fail.
const once = (idField) => (items, ctx) => {
  const seen = new Set();
  items.forEach((item, index) => {
    if (seen.has(item[idField])) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: [index, idField],
        params: { reason: 'duplicate' },
      });
    }
    seen.add(item[idField]);
  });
};
const before = (a, b) =>
  a.major < b.major || (a.major === b.major && a.minor < b.minor);

/**
 * Where an item's previous versions go wrong (ADR 0031): a number given
 * twice, or one at or past the item's version.
 *
 * @param {Object} item as a file or the follow carries it
 * @returns {{ index: number, reason: 'duplicate'|'not_before_version' }|null}
 */
function misplacedPastVersion(item) {
  const seen = new Set();
  const past = item.pastVersions || [];
  for (let index = 0; index < past.length; index += 1) {
    const { major, minor } = past[index];
    const label = `${major}.${minor}`;
    if (seen.has(label)) return { index, reason: 'duplicate' };
    if (!item.version || !before(past[index], item.version)) {
      return { index, reason: 'not_before_version' };
    }
    seen.add(label);
  }
  return null;
}
const pastVersionsInOrder = (items, ctx) => {
  items.forEach((item, index) => {
    const misplaced = misplacedPastVersion(item);
    if (misplaced) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: [index, 'pastVersions', misplaced.index],
        params: { reason: misplaced.reason },
      });
    }
  });
};
const fileOf = (format) =>
  z
    .object({
      format: z.literal(format),
      origin: z.string(),
      exportedAt: z.string(),
      exportedBy: z.string(),
      expertises: z
        .array(ITEMS_BY_FORMAT[format].expertise)
        .superRefine(once('expertiseId'))
        .superRefine(pastVersionsInOrder),
      skills: z
        .array(ITEMS_BY_FORMAT[format].skill)
        .superRefine(once('skillId'))
        .superRefine(pastVersionsInOrder),
    })
    .passthrough();
const FILES = Object.fromEntries(
  READABLE_FORMATS.map((format) => [format, fileOf(format)])
);
const FILE = FILES[FORMAT];

// Why a field is refused, as one of the few reasons the interface words,
// each its error code; a refusal none of them names is SKILLS_EXPORT_INVALID.
const REFUSALS = {
  missing: ERROR_CODES.SKILLS_EXPORT_FIELD_MISSING,
  wrong_type: ERROR_CODES.SKILLS_EXPORT_FIELD_WRONG_TYPE,
  not_allowed: ERROR_CODES.SKILLS_EXPORT_FIELD_NOT_ALLOWED,
  too_big: ERROR_CODES.SKILLS_EXPORT_FIELD_TOO_BIG,
  too_small: ERROR_CODES.SKILLS_EXPORT_FIELD_TOO_SMALL,
  duplicate: ERROR_CODES.SKILLS_EXPORT_FIELD_DUPLICATE,
  not_before_version: ERROR_CODES.SKILLS_EXPORT_PAST_VERSION_NOT_BEFORE,
};

const valueAt = (json, path) =>
  path.reduce((value, key) => (value == null ? undefined : value[key]), json);

function reasonOf(issue, json) {
  switch (issue.code) {
    case 'custom':
      return issue.params && issue.params.reason;
    case 'invalid_type':
      return valueAt(json, issue.path) == null ? 'missing' : 'wrong_type';
    case 'invalid_value':
    case 'invalid_format':
      return 'not_allowed';
    case 'too_big':
    case 'too_small':
      return issue.code;
    default:
      return undefined;
  }
}

// A test case's input that is not an object of named fields: refused as the
// back office refuses it, in the same words, whatever way the case came in.
const isTestCaseInput = (path, reason) =>
  reason === 'wrong_type' &&
  path[path.length - 1] === 'input' &&
  path[path.length - 3] === 'testCases';

/**
 * A skills export read from its JSON, or a 400 saying why it cannot be: an
 * unknown format (SKILLS_EXPORT_FORMAT_UNKNOWN), or a content that fails
 * validation (a SKILLS_EXPORT_FIELD_* code, or SKILLS_EXPORT_INVALID), with
 * the `field` refused. The whole file is refused, before anything is shown.
 */
function readSkillsExport(json) {
  if (!json || !READABLE_FORMATS.includes(json.format)) {
    throw createError(400, ERROR_CODES.SKILLS_EXPORT_FORMAT_UNKNOWN, {
      format: String(json && json.format),
      expected: FORMAT,
    });
  }
  const parsed = FILES[json.format].safeParse(json);
  if (!parsed.success) {
    const [issue] = parsed.error.issues;
    const reason = reasonOf(issue, json);
    const code = isTestCaseInput(issue.path, reason)
      ? ERROR_CODES.SKILL_TEST_CASE_INPUT_NOT_OBJECT
      : REFUSALS[reason] || ERROR_CODES.SKILLS_EXPORT_INVALID;
    throw createError(400, code, { field: issue.path.join('.') });
  }
  return parsed.data;
}

// The content fields of a version a file carries, by kind: those of the
// models' versions (VERSION_CONTENT_FIELDS), which a test keeps equal.
const RELEASE_FIELDS = [
  'major',
  'minor',
  'changelog',
  'releaseNotes',
  'authorName',
];
const versionFieldsOf = (schema) =>
  Object.keys(schema.shape.version.shape).filter(
    (field) => !RELEASE_FIELDS.includes(field)
  );
const VERSION_FIELDS = {
  expertise: versionFieldsOf(EXPERTISE),
  skill: versionFieldsOf(SKILL),
};

module.exports = {
  FORMAT,
  READABLE_FORMATS,
  SOURCE,
  FILE,
  readSkillsExport,
  misplacedPastVersion,
  VERSION_FIELDS,
  // What a file holds of one item, by format, for production's answer to a
  // copy.
  ITEMS_BY_FORMAT,
};
