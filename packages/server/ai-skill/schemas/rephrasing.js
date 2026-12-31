'use strict';

const { z } = require('zod');

const {
  ORIENTATIONS,
  MAX_FIELDS,
  MAX_QUESTIONS,
  MAX_QUESTION_LENGTH,
  FIELD_VERSIONS,
} = require('../../../shared/text-rephrasing/rephrasing-limits.js');

/**
 * The rephrasing (ADR 0043): the marked texts of a field or a block go in,
 * versions come out, or questions when none can be written. The same contract
 * for both: a field gets several versions of one text, a block one version of
 * several.
 */

// An alternative text describes an image the model does not see.
const REPHRASED_ROLES = Object.freeze(['title', 'text', 'button']);

const answersSchema = z.array(
  z.object({ question: z.string().min(1), answer: z.string().min(1) }).strict()
);

// The registry (./index.js) hands over what every skill of text generation
// reads the same way.
const rephrasingInputOf = ({
  emailCopySchema,
  expertiseArraySchema,
  userLanguageSchema,
}) =>
  z
    .object({
      fields: z
        .array(
          z
            .object({
              path: z.string().min(1),
              role: z.enum(REPHRASED_ROLES),
              text: z.string().min(1),
            })
            .strict()
        )
        .min(1),
      // The rest of the email, to stay coherent with it, never to rewrite.
      content: emailCopySchema.optional(),
      emailType: z.string().optional(),
      orientation: z.enum(ORIENTATIONS).optional(),
      instruction: z.string().min(1).optional(),
      versionCount: z.number().int().min(1).max(FIELD_VERSIONS),
      // False once the user was asked: the skill then writes with what it has.
      mayAsk: z.boolean(),
      answers: answersSchema.optional(),
      // The versions the user already saw: the skill moves away from them.
      avoid: z.array(z.string()).optional(),
      userLanguage: userLanguageSchema.optional(),
      expertise: expertiseArraySchema.optional(),
    })
    .strict();

const MAX_VERSIONS = 10;
const MAX_ANGLE_LENGTH = 200;
const MAX_TEXT_LENGTH = 10000;

// A label a few characters too long is cut rather than lose the answer.
const labelUpTo = (max, min = 0) =>
  z.preprocess(
    (value) => (typeof value === 'string' ? value.slice(0, max) : value),
    min ? z.string().min(min).max(max) : z.string().max(max)
  );

// Some engines write `null` for a property they leave out.
const orLeftOut = (schema) =>
  z
    .preprocess(
      (value) => (value === null ? undefined : value),
      schema.optional()
    )
    .optional();

const rephrasingOutput = z
  .object({
    versions: orLeftOut(
      z
        .array(
          z
            .object({
              angle: labelUpTo(MAX_ANGLE_LENGTH),
              fields: z
                .array(
                  z
                    .object({
                      field: z
                        .string()
                        .min(1)
                        .describe('The path of the field'),
                      text: z.string().max(MAX_TEXT_LENGTH),
                    })
                    .strict()
                )
                .min(1)
                .max(MAX_FIELDS),
            })
            .strict()
        )
        .max(MAX_VERSIONS)
    ).describe(
      'The versions, as many as versionCount. Left out with questions.'
    ),
    questions: orLeftOut(
      z.preprocess(
        (value) =>
          Array.isArray(value) ? value.slice(0, MAX_QUESTIONS) : value,
        z
          .array(
            z
              .object({
                question: labelUpTo(MAX_QUESTION_LENGTH, 1),
                hint: orLeftOut(labelUpTo(MAX_ANGLE_LENGTH)),
              })
              .strict()
          )
          .max(MAX_QUESTIONS)
      )
    ).describe(
      'Only when mayAsk is true and no version can be written without inventing: 1 to 3 questions, in place of the versions.'
    ),
  })
  .strict()
  .superRefine(({ versions = [], questions = [] }, ctx) => {
    if (Boolean(versions.length) === Boolean(questions.length)) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: 'either versions or questions',
      });
    }
  });

module.exports = { REPHRASED_ROLES, rephrasingInputOf, rephrasingOutput };
