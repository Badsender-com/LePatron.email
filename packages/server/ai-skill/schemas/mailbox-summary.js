'use strict';

const { z } = require('zod');

const {
  EMAIL_READING_LIMITS,
  lengthOf,
} = require('../../../shared/text-generation/email-reading-limits.js');

/**
 * The mailbox summary simulation (ADR 0042): the email reading the editor
 * measured goes in, the simulations and the diagnosis come out.
 *
 * The code decides what a mailbox reads and where each block sits; the skill
 * only simulates. Its output is bounded, so that a model's answer can never
 * fill the panel.
 */

// The restitutions simulated, in the order the panel shows them.
const RESTITUTIONS = Object.freeze([
  'apple-mail-list',
  'apple-mail-open',
  'gmail',
  'outlook',
]);
const MAILBOXES = Object.freeze(['apple-mail', 'gmail', 'outlook']);
const RISKS = Object.freeze(['not-read', 'left-out', 'ambiguous']);

const BLOCK_ROLES = Object.freeze(['title', 'text', 'button', 'image']);
const AREAS = Object.freeze(['header', 'body', 'footer']);

const emailLine = z.string().max(EMAIL_READING_LIMITS.maxLineLength);

const blockSchema = z
  .object({
    role: z.enum(BLOCK_ROLES),
    area: z.enum(AREAS),
    read: z.boolean(),
    text: z.string().max(EMAIL_READING_LIMITS.maxTextLength).optional(),
    alt: z.string().max(EMAIL_READING_LIMITS.maxAltLength).optional(),
    linked: z.boolean().optional(),
    main: z.literal(true).optional(),
    position: z
      .object({
        third: z.enum(['first', 'middle', 'last']),
        button: z.enum(['before', 'after']).optional(),
      })
      .strict()
      .optional(),
  })
  .strict();

const hasText = (block) => Boolean(block.text && block.text.trim());

const emailReadingSchema = z
  .object({
    subject: emailLine.optional(),
    preheader: emailLine.optional(),
    blocks: z.array(blockSchema).min(1).max(EMAIL_READING_LIMITS.maxBlocks),
  })
  .strict()
  .superRefine(({ blocks }, ctx) => {
    const issue = (message) =>
      ctx.addIssue({ code: z.ZodIssueCode.custom, message });
    blocks.forEach((block) => {
      if (block.role === 'image' && block.read) issue('an image is never read');
      if (block.role !== 'image' && !hasText(block)) {
        issue('a block of text without text');
      }
    });
    if (!blocks.some((block) => block.read && hasText(block))) {
      issue('nothing a mailbox reads');
    }
    if (blocks.filter((block) => block.main).length > 1) {
      issue('two main buttons');
    }
    // The alternative texts are sent to the model too.
    const total = blocks.reduce((sum, block) => sum + lengthOf(block), 0);
    if (total > EMAIL_READING_LIMITS.maxTotalLength) {
      issue('more text than a request holds');
    }
  });

const languageSchema = z
  .string()
  .regex(/^[a-z]{2}$/)
  .describe('ISO 639-1');

// The skill's contract reads the expertise and the user's language as every
// skill of text generation does: the registry (./index.js) hands them over.
const mailboxSummaryInputOf = ({ expertiseArraySchema, userLanguageSchema }) =>
  z
    .object({
      reading: emailReadingSchema,
      // The language of the email when the editor knows it; otherwise the
      // skill detects it and returns it.
      emailLanguage: languageSchema.optional(),
      userLanguage: userLanguageSchema.optional(),
      expertise: expertiseArraySchema.optional(),
    })
    .strict();

const MAX_LINE_LENGTH = 600;
const MAX_FACT_LENGTH = 120;
const MAX_ADVICE_LENGTH = 160;
const MAX_ACTION_LENGTH = 60;
const MAX_POINT_LENGTH = 200;
const MAX_LEAD_LENGTH = 600;
const MAX_FACTS = 30;
const MAX_KEY_FACTS = 10;
const MAX_LIMITS = 3;

/** A text cut at the last word that fits, an ellipsis after it. */
function cutText(value, max) {
  if (typeof value !== 'string' || value.length <= max) return value;
  const start = value.slice(0, max - 1);
  const lastSpace = start.lastIndexOf(' ');
  const end = lastSpace > max / 2 ? lastSpace : start.length;
  return `${start.slice(0, end).trimEnd()}…`;
}

/**
 * The bounds of the output: the model is told them, and what goes past is cut
 * rather than refused. An answer is long and billed: one label a few
 * characters too long must not lose it. Its structure stays strict.
 */
const textUpTo = (max) =>
  z.preprocess((value) => cutText(value, max), z.string().min(1).max(max));
const listUpTo = (max, item) =>
  z.preprocess(
    (value) => (Array.isArray(value) ? value.slice(0, max) : value),
    z.array(item).max(max)
  );

const line = textUpTo(MAX_LINE_LENGTH);

/**
 * The shape each mailbox gives its summary (ADR 0042, amended by #1893):
 * a lead (one or more sentences) and bullets, each required, allowed or
 * refused. Gmail shows two or three short bullets, never a paragraph.
 *
 * The JSON Schema the model is given cannot hold a rule across fields: the
 * descriptions of the fields say it (`simulationSchema`).
 */
const SHAPES = Object.freeze({
  'apple-mail-list': { lead: true, points: [0, 0] },
  'apple-mail-open': { lead: true, points: [0, 0] },
  gmail: { lead: false, points: [2, 3] },
  outlook: { lead: true, points: [1, 6] },
});

/** The bullets past what the mailbox shows, left out. */
function withoutExtraPoints(simulation) {
  const shape = simulation && SHAPES[simulation.restitution];
  if (!shape || !shape.points[1] || !Array.isArray(simulation.points)) {
    return simulation;
  }
  return { ...simulation, points: simulation.points.slice(0, shape.points[1]) };
}

const simulationShape = z
  .object({
    restitution: z.enum(RESTITUTIONS),
    lead: textUpTo(MAX_LEAD_LENGTH)
      .optional()
      .describe(
        'The sentences of the summary. Required for apple-mail-list, apple-mail-open and outlook; left out for gmail.'
      ),
    points: z
      .array(textUpTo(MAX_POINT_LENGTH))
      .optional()
      .describe(
        'The bullets of the summary. gmail: 2 or 3; outlook: 1 to 6; left out for apple-mail-list and apple-mail-open.'
      ),
    // A short label; none when the summary lets the reader understand no action.
    understoodAction: textUpTo(MAX_ACTION_LENGTH).nullable(),
  })
  .strict()
  .superRefine((simulation, ctx) => {
    const shape = SHAPES[simulation.restitution];
    const [min, max] = shape.points;
    const points = (simulation.points || []).length;
    if (Boolean(simulation.lead) !== shape.lead) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: `${simulation.restitution}: ${
          shape.lead ? 'a lead' : 'no lead'
        }`,
      });
    }
    if (points < min || points > max) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: `${simulation.restitution}: ${min} to ${max} bullets`,
      });
    }
  });

const simulationSchema = z.preprocess(withoutExtraPoints, simulationShape);

const mailboxSummaryOutput = z
  .object({
    emailLanguage: languageSchema.optional(),
    simulations: z
      .array(simulationSchema)
      .length(RESTITUTIONS.length)
      .refine(
        (simulations) =>
          new Set(simulations.map((s) => s.restitution)).size ===
          RESTITUTIONS.length,
        'one simulation per restitution'
      )
      .describe(`One per restitution, each once: ${RESTITUTIONS.join(', ')}.`),
    // The facts that engage the brand, and the summaries that keep each.
    keyFacts: listUpTo(
      MAX_KEY_FACTS,
      z
        .object({
          fact: textUpTo(MAX_FACT_LENGTH),
          keptIn: z.array(z.enum(RESTITUTIONS)).max(RESTITUTIONS.length),
        })
        .strict()
    ),
    factsAtRisk: listUpTo(
      MAX_FACTS,
      z
        .object({
          fact: textUpTo(MAX_FACT_LENGTH),
          risk: z.enum(RISKS),
          // What to change, in the imperative: never why, the rule says it.
          advice: textUpTo(MAX_ADVICE_LENGTH),
          mailboxes: z.array(z.enum(MAILBOXES)).min(1).max(MAILBOXES.length),
          // The sections of the writing expertise that fix it.
          ruleIds: listUpTo(5, z.string().min(1).max(100)),
        })
        .strict()
    ),
    unread: listUpTo(
      MAX_FACTS,
      z.object({ content: line, information: line }).strict()
    ),
    limits: listUpTo(MAX_LIMITS, line),
  })
  .strict();

module.exports = {
  RESTITUTIONS,
  MAILBOXES,
  RISKS,
  SHAPES,
  emailReadingSchema,
  mailboxSummaryInputOf,
  languageSchema,
  mailboxSummaryOutput,
};
