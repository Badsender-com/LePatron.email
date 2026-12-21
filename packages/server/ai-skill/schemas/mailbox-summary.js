'use strict';

const { z } = require('zod');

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

const MAX_BLOCKS = 400;
const MAX_TEXT_LENGTH = 5000;
const MAX_ALT_LENGTH = 1000;
const MAX_EMAIL_LINE_LENGTH = 500;
// About as much text as text generation accepts, footer included.
const MAX_READ_TEXT = 60000;

const blockSchema = z
  .object({
    role: z.enum(BLOCK_ROLES),
    area: z.enum(AREAS),
    read: z.boolean(),
    text: z.string().max(MAX_TEXT_LENGTH).optional(),
    alt: z.string().max(MAX_ALT_LENGTH).optional(),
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
    subject: z.string().max(MAX_EMAIL_LINE_LENGTH).optional(),
    preheader: z.string().max(MAX_EMAIL_LINE_LENGTH).optional(),
    blocks: z.array(blockSchema).min(1).max(MAX_BLOCKS),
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
    const read = blocks.reduce(
      (sum, block) => sum + (block.text || '').length,
      0
    );
    if (read > MAX_READ_TEXT) issue('more text than a request holds');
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

const line = z.string().min(1).max(MAX_LINE_LENGTH);

/**
 * The shape each mailbox gives its summary (ADR 0042, amended by #1893):
 * a lead (one or more sentences) and bullets, each required, allowed or
 * refused. Gmail shows two or three short bullets, never a paragraph.
 */
const SHAPES = Object.freeze({
  'apple-mail-list': { lead: true, points: [0, 0] },
  'apple-mail-open': { lead: true, points: [0, 0] },
  gmail: { lead: false, points: [2, 3] },
  outlook: { lead: true, points: [1, 6] },
});

const simulationSchema = z
  .object({
    restitution: z.enum(RESTITUTIONS),
    lead: z.string().min(1).max(MAX_LEAD_LENGTH).optional(),
    points: z.array(z.string().min(1).max(MAX_POINT_LENGTH)).optional(),
    // A short label; none when the summary lets the reader understand no action.
    understoodAction: z.string().min(1).max(MAX_ACTION_LENGTH).nullable(),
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
      ),
    // The facts that engage the brand, and the summaries that keep each.
    keyFacts: z
      .array(
        z
          .object({
            fact: z.string().min(1).max(MAX_FACT_LENGTH),
            keptIn: z.array(z.enum(RESTITUTIONS)).max(RESTITUTIONS.length),
          })
          .strict()
      )
      .max(MAX_KEY_FACTS),
    factsAtRisk: z
      .array(
        z
          .object({
            fact: z.string().min(1).max(MAX_FACT_LENGTH),
            risk: z.enum(RISKS),
            // What to change, in the imperative: never why, the rule says it.
            advice: z.string().min(1).max(MAX_ADVICE_LENGTH),
            mailboxes: z.array(z.enum(MAILBOXES)).min(1),
            // The sections of the writing expertise that fix it.
            ruleIds: z.array(z.string().min(1).max(100)).max(5),
          })
          .strict()
      )
      .max(MAX_FACTS),
    unread: z
      .array(z.object({ content: line, information: line }).strict())
      .max(MAX_FACTS),
    limits: z.array(line).max(MAX_LIMITS),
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
