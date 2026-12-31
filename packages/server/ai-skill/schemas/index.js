'use strict';

const { z } = require('zod');

/**
 * Zod schema registry for LePatron Skills IA.
 *
 * Each skill in DB references an input/output schema by id (skillId.inputSchemaId
 * and outputSchemaId fields). Schemas live in this repo because they are part of
 * the API contract between skills and their callers — versioned via git, not DB.
 *
 * Adding a new schema: declare it below, export it through the `schemas` map.
 * Removing or breaking changes: create a new constant (e.g. `redactionCtaInputV2`)
 * rather than mutating the previous one. See ARCHITECTURE-CIBLE §6.1.
 */

// --- Shared sub-schemas ---

// Shape of the expertise entries the playground runner injects into the input
// (only when at least one expertise resolves). Any skill that consumes
// expertise must declare `expertise: expertiseArraySchema.optional()` in its
// input schema — reuse this constant in future typed schemas
// (redactionCtaInput, qcSubjectInput, …).
const expertiseArraySchema = z.array(
  z.object({
    expertiseId: z.string(),
    title: z.string(),
    body: z.string(),
    examplesGood: z.array(z.string()).optional(),
    examplesBad: z.array(z.string()).optional(),
  })
);

// The languages of the interface. What a skill writes for the user to read,
// an angle or a reason, is in the user's; what it writes into the email stays
// in the email's. Optional: a skill version may already read it before the
// code sends it, and the other way round. An enumeration: the value reaches
// the prompt.
const USER_LANGUAGES = Object.freeze(['fr', 'en']);
const userLanguageSchema = z.enum(USER_LANGUAGES);

// --- Generic demonstration schemas (used by the seed skill `generic.text`) ---

const genericTextInput = z
  .object({
    prompt: z.string().min(1),
    context: z.string().optional(),
    expertise: expertiseArraySchema.optional(),
  })
  .strict();

const genericTextOutput = z
  .object({
    text: z.string(),
  })
  .strict();

// --- Text generation (subject, preheader) ---

// The email as the editor shows it: each piece of text with its role, in
// reading order. Built by the editor, never by the skill.
const emailCopySchema = z
  .array(
    z
      .object({
        role: z.enum(['title', 'text', 'button']),
        text: z.string().min(1),
      })
      .strict()
  )
  .min(1);

// The angle names the approach of a proposal in a few words, shown next to it.
const MAX_PROPOSAL_ANGLE_LENGTH = 200;

// Three proposals or more: the feature shows three side by side, the first
// that respect its rules. A skill that answers two has not done its job; a
// model that answers four, though asked for three, is not refused for it. Ten
// at most: past that, the answer is not one of proposals.
const MIN_PROPOSALS = 3;
const MAX_PROPOSALS = 10;
const textProposalsOutput = z
  .object({
    proposals: z
      .array(
        z
          .object({
            text: z.string().min(1),
            angle: z.string().min(1).max(MAX_PROPOSAL_ANGLE_LENGTH),
          })
          .strict()
      )
      .min(MIN_PROPOSALS)
      .max(MAX_PROPOSALS),
  })
  .strict();

const subjectGenInput = z
  .object({
    content: emailCopySchema,
    emailType: z.string().optional(),
    currentSubject: z.string().optional(),
    brief: z.string().optional(),
    // The proposals the user already saw: the skill moves away from them.
    avoid: z.array(z.string()).optional(),
    userLanguage: userLanguageSchema.optional(),
    expertise: expertiseArraySchema.optional(),
  })
  .strict();

const subjectGenOutput = textProposalsOutput;

const preheaderGenInput = z
  .object({
    content: emailCopySchema,
    // The subject the user picked: the preheader complements it. Absent when
    // the subject is set elsewhere: the preheader carries the main point.
    subject: z.string().min(1).optional(),
    emailType: z.string().optional(),
    currentPreheader: z.string().optional(),
    brief: z.string().optional(),
    avoid: z.array(z.string()).optional(),
    userLanguage: userLanguageSchema.optional(),
    expertise: expertiseArraySchema.optional(),
  })
  .strict();

const preheaderGenOutput = textProposalsOutput;

// Spelling correction (ADR 0011): the visible text of the fields of one block,
// each with its path; the skill answers corrections the code then places.
// A non-breaking space is written {nbsp}, in the text as in the corrections:
// the model can neither write the character nor tell it from a space.
const FIELD_ROLES = ['title', 'text', 'button', 'alt'];

const correctionInput = z
  .object({
    fields: z
      .array(
        z
          .object({
            path: z.string().min(1),
            role: z.enum(FIELD_ROLES),
            text: z.string().min(1),
          })
          .strict()
      )
      .min(1),
    userLanguage: userLanguageSchema.optional(),
    expertise: expertiseArraySchema.optional(),
  })
  .strict();

// Bounds a model's answer cannot exceed: corrections of a block, excerpts of a
// few words.
const MAX_CORRECTIONS = 100;
const MAX_EXCERPT_LENGTH = 1000;
// A reason too long is cut where the panel shows it (text-correction.service),
// rather than failing a whole lot of the email for one wordy sentence.
const MAX_REASON_LENGTH = 1000;

const correctionOutput = z
  .object({
    // None for a text without mistake.
    corrections: z
      .array(
        z
          .object({
            field: z.string().min(1),
            // An exact excerpt of the field's text, long enough to be found once.
            before: z.string().min(1).max(MAX_EXCERPT_LENGTH),
            after: z.string().max(MAX_EXCERPT_LENGTH),
            reason: z.string().min(1).max(MAX_REASON_LENGTH),
          })
          .strict()
      )
      .max(MAX_CORRECTIONS),
  })
  .strict();

// The mailbox summary simulation (ADR 0042): the email reading in, the
// simulations and the diagnosis out.
const {
  mailboxSummaryInputOf,
  mailboxSummaryOutput,
} = require('./mailbox-summary.js');

const mailboxSummaryInput = mailboxSummaryInputOf({
  expertiseArraySchema,
  userLanguageSchema,
});

// The rephrasing (ADR 0043): marked texts in, versions or questions out.
const { rephrasingInputOf, rephrasingOutput } = require('./rephrasing.js');

const rephrasingInput = rephrasingInputOf({
  emailCopySchema,
  expertiseArraySchema,
  userLanguageSchema,
});

const schemas = Object.freeze({
  genericTextInput,
  genericTextOutput,
  subjectGenInput,
  subjectGenOutput,
  preheaderGenInput,
  preheaderGenOutput,
  correctionInput,
  correctionOutput,
  mailboxSummaryInput,
  mailboxSummaryOutput,
  rephrasingInput,
  rephrasingOutput,
});

/**
 * @param {string} schemaId
 * @returns {import('zod').ZodTypeAny | undefined}
 */
function getSchema(schemaId) {
  // Via hasSchema rather than a bare lookup: `getSchema('constructor')` would
  // otherwise return a truthy non-schema and blow up on .safeParse.
  return hasSchema(schemaId) ? schemas[schemaId] : undefined;
}

/**
 * @returns {string[]}
 */
function listSchemaIds() {
  return Object.keys(schemas);
}

/**
 * @param {string} schemaId
 * @returns {boolean}
 */
function hasSchema(schemaId) {
  return Object.prototype.hasOwnProperty.call(schemas, schemaId);
}

/**
 * The schemas a skill's version names that this code does not hold: a draft
 * written in production before its feature's code ships (ADR 0019).
 *
 * @param {{ inputSchemaId?: string, outputSchemaId?: string }} version
 * @returns {string[]}
 */
function missingSchemaIds(version) {
  return [version.inputSchemaId, version.outputSchemaId].filter(
    (id) => id && !hasSchema(id)
  );
}

module.exports = {
  schemas,
  getSchema,
  listSchemaIds,
  hasSchema,
  missingSchemaIds,
  expertiseArraySchema,
  FIELD_ROLES,
  USER_LANGUAGES,
};
