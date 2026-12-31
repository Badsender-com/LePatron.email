'use strict';

const { z } = require('zod');

const {
  EMAIL_COPY_LIMITS,
} = require('../../shared/text-generation/email-copy-limits.js');

/**
 * The email copy a request of text generation carries, as the editor shows it:
 * what the subject, the preheader and the rephrasing read of the email.
 */
const contentSchema = z
  .array(
    z.object({
      role: z.enum(['title', 'text', 'button']),
      text: z
        .string()
        .max(EMAIL_COPY_LIMITS.maxTextLength)
        .refine((text) => text.trim().length > 0),
    })
  )
  .min(1)
  .max(EMAIL_COPY_LIMITS.maxItems)
  .refine(
    (content) =>
      content.reduce((total, piece) => total + piece.text.length, 0) <=
      EMAIL_COPY_LIMITS.maxTotalLength
  );

module.exports = { contentSchema };
