'use strict';

const { z } = require('zod');
const createError = require('http-errors');

const skillInvocation = require('../ai-skill/services/skill-invocation.service.js');
const AIFeatureTypes = require('../constant/ai-feature-type.js');
const ERROR_CODES = require('../constant/error-codes.js');
const { REPHRASED_ROLES } = require('../ai-skill/schemas/rephrasing.js');
const { contentSchema } = require('./request-content.js');
const {
  brokenRule,
  newFigures,
} = require('../../shared/text-rephrasing/marked-text.js');
const {
  turnedFields,
} = require('../../shared/text-rephrasing/text-language.js');
const {
  typeset,
  apostropheOf,
} = require('../../shared/text-rephrasing/typography.js');
const limits = require('../../shared/text-rephrasing/rephrasing-limits.js');
const {
  readRequest,
  prepare,
  compact,
  userLanguageOf,
  toSkillExpertise,
  toConsumed,
  toHttpError,
} = require('./invocation-context.js');

/**
 * The rephrasing of a text field or of a block (ADR 0043), an action of text
 * generation.
 *
 * The editor sends the texts with their links as numbers: no address reaches
 * the model. The skill answers versions, or questions when it cannot write
 * any; the code checks that each text kept its links and its variables before
 * the editor sees it. Nothing is kept between two requests: the answers come
 * back with the request they complete.
 */

// A whole block takes a reasoning model longer than a subject: the ceiling of
// one request, not a wait.
const REPHRASING_TIMEOUT_MS = 90 * 1000;

const id = z.string().min(1).max(limits.MAX_BLOCK_ID_LENGTH);
const path = z.string().min(1).max(limits.MAX_PATH_LENGTH);

const requestSchema = z
  .object({
    mailingId: z.string().min(1),
    target: z
      .object({
        kind: z.enum(['blockField', 'block']),
        blockId: id,
        blockType: id,
        field: path.optional(),
      })
      .strict(),
    fields: z
      .array(
        z
          .object({
            path,
            role: z.enum(REPHRASED_ROLES),
            text: z.string().trim().min(1).max(limits.MAX_FIELD_LENGTH),
          })
          .strict()
      )
      .min(1)
      .max(limits.MAX_FIELDS),
    content: contentSchema.optional(),
    orientation: z.enum(limits.ORIENTATIONS).optional(),
    instruction: z
      .string()
      .trim()
      .min(1)
      .max(limits.MAX_INSTRUCTION_LENGTH)
      .optional(),
    // Present, even empty, once the user was asked: no second round.
    answers: z
      .array(
        z
          .object({
            question: z.string().min(1).max(limits.MAX_QUESTION_LENGTH),
            answer: z.string().trim().min(1).max(limits.MAX_ANSWER_LENGTH),
          })
          .strict()
      )
      .max(limits.MAX_QUESTIONS)
      .optional(),
    avoid: z
      .array(z.string().min(1).max(limits.MAX_TOTAL_LENGTH))
      .max(limits.MAX_AVOID)
      .optional(),
  })
  .strict()
  .superRefine(({ target, fields, orientation, instruction }, ctx) => {
    const issue = (message) =>
      ctx.addIssue({ code: z.ZodIssueCode.custom, message });
    if (!orientation && !instruction) issue('an orientation or an instruction');
    const paths = fields.map((field) => field.path);
    if (new Set(paths).size !== paths.length) issue('a field sent twice');
    const total = fields.reduce((sum, field) => sum + field.text.length, 0);
    if (total > limits.MAX_TOTAL_LENGTH)
      issue('more text than a request holds');
    if (target.kind === 'blockField') {
      if (paths.length !== 1 || paths[0] !== target.field) {
        issue('a field target sends its field alone');
      }
    } else if (target.field !== undefined) {
      issue('a block target names no field');
    }
  });

// Control and bidirectional characters, which no text needs and which would
// disguise what the user reads before applying it.
// eslint-disable-next-line no-control-regex
const HIDDEN_CHARACTERS = /[\u0000-\u0009\u000b-\u001f\u007f\u202a-\u202e\u2066-\u2069]/g;

/**
 * A version field by field: those that keep the language, the links, the
 * variables and the bold of the original, and those left out with the rule they
 * broke. A field the skill did not rewrite, or gave back unchanged, keeps its
 * text too. The typography is set here, not refused.
 */
function screenVersion({ angle, fields: rewritten }, sent, sources) {
  const originalOf = new Map(sent.map((field) => [field.path, field.text]));
  const textOf = new Map(
    rewritten
      .filter(({ field }) => originalOf.has(field))
      .map(({ field, text }) => [
        field,
        typeset(
          text.replace(HIDDEN_CHARACTERS, '').trim(),
          // The form of the field, or else of the email around it.
          apostropheOf([originalOf.get(field), ...sources])
        ),
      ])
  );
  const turned = turnedFields(
    [...textOf].map(([field, text]) => ({
      path: field,
      original: originalOf.get(field),
      text,
    }))
  );
  const fields = [];
  const leftOut = [];
  sent.forEach(({ path: field, text: original }) => {
    const text = textOf.get(field);
    let rule = null;
    if (text === undefined) rule = 'missing';
    else if (text === original || text === typeset(original)) {
      rule = 'unchanged';
    } else {
      rule =
        brokenRule(original, text) || (turned.has(field) ? 'language' : null);
    }
    if (rule) leftOut.push({ path: field, rule });
    else {
      fields.push({ path: field, text, newFigures: newFigures(text, sources) });
    }
  });
  return { angle, fields, leftOut };
}

/**
 * @param {{ user: Object, body: Object }} params
 * @returns {Promise<{ versions: Array, questions: Array, dropped: number }>}
 *   `dropped`: versions of which nothing could be kept
 */
async function rephraseText({ user, body }) {
  const request = readRequest(requestSchema, body);
  const prepared = await prepare({
    user,
    mailingId: request.mailingId,
    scope: 'reformulation',
  });
  const { expertise, emailType } = prepared;
  const { fields, content, orientation, instruction, answers } = request;
  const mayAsk = answers === undefined;
  const versionCount =
    request.target.kind === 'block'
      ? limits.BLOCK_VERSIONS
      : limits.FIELD_VERSIONS;

  let output;
  try {
    ({ output } = await skillInvocation.invoke({
      skillId: 'redaction.reformulation',
      featureType: AIFeatureTypes.TEXT_GENERATION,
      invocationSource: 'text-generation.rephrasing',
      groupId: prepared.groupId,
      userId: user.id,
      input: {
        fields,
        versionCount,
        mayAsk,
        ...compact({
          content,
          emailType,
          orientation,
          instruction,
          answers: answers && answers.length ? answers : undefined,
          avoid: request.avoid,
          // The angles and the questions, which the user reads.
          userLanguage: userLanguageOf(user),
        }),
        expertise: expertise.map(toSkillExpertise),
      },
      expertiseConsumed: expertise.map(toConsumed),
      options: { timeoutMs: REPHRASING_TIMEOUT_MS },
    }));
  } catch (err) {
    throw toHttpError(err);
  }

  const { versions = [], questions = [] } = output;
  if (questions.length) {
    // Asked once already: the user waits for a text, not for more questions.
    if (!mayAsk) throw createError(502, ERROR_CODES.TEXT_GENERATION_FAILED);
    return { versions: [], questions, dropped: 0 };
  }

  const sources = [
    ...fields.map((field) => field.text),
    ...(content || []).map((piece) => piece.text),
    ...(answers || []).map(({ answer }) => answer),
    instruction || '',
  ];
  const screened = versions
    .slice(0, versionCount)
    .map((version) => screenVersion(version, fields, sources));
  const kept = screened.filter((version) => version.fields.length);
  return {
    versions: kept,
    questions: [],
    dropped: screened.length - kept.length,
  };
}

module.exports = { rephraseText };
