'use strict';

/**
 * A feature skill's test cases (ADR 0019): what a case must hold, checked
 * before a draft is saved and when a skills file is read.
 *
 * The version model declares the same rule, but Mongoose only applies it at
 * save time, as a ValidationError the API answers with a 500. Checking it
 * first lets the person read which case is incomplete.
 */

const createError = require('http-errors');
const { z } = require('zod');
const ERROR_CODES = require('../../constant/error-codes.js');

const isPlainObject = (value) =>
  Boolean(value) && typeof value === 'object' && !Array.isArray(value);

// A case's input is what a feature sends its skill: an object of named
// fields, as the skill's input schema declares them. A text or a list never
// reaches the schema, so the replay could only fail on it.
const INPUT = z.unknown().superRefine((value, ctx) => {
  if (value === undefined || value === null) {
    ctx.addIssue({
      code: z.ZodIssueCode.custom,
      message: 'Required',
      params: { reason: 'missing' },
    });
  } else if (!isPlainObject(value)) {
    ctx.addIssue({
      code: z.ZodIssueCode.custom,
      message: 'An object of named fields',
      params: { reason: 'wrong_type' },
    });
  }
});

const TEST_CASE = z.object({
  // The reason words the refusal of an imported file (skills-export.format.js).
  name: z.string().refine((value) => value.trim().length > 0, {
    message: 'Required',
    params: { reason: 'missing' },
  }),
  input: INPUT,
  expectedOutput: z.unknown().optional(),
  notes: z.string().optional(),
});

const TEST_CASES = z.array(TEST_CASE);

/**
 * @param {unknown} testCases what a request gives as a version's test cases
 * @throws {HttpError} 400 `SKILL_TEST_CASE_INVALID`, or
 *   `SKILL_TEST_CASE_INPUT_NOT_OBJECT` for an input that is not an object,
 *   with the `index` of the first case at fault (and its `position`, from 1)
 *   and the `field` at fault
 */
function assertTestCases(testCases) {
  const result = TEST_CASES.safeParse(testCases);
  if (result.success) return;
  const [issue] = result.error.issues;
  const [index, field] = issue.path;
  const notObject = issue.params?.reason === 'wrong_type';
  const code = notObject
    ? ERROR_CODES.SKILL_TEST_CASE_INPUT_NOT_OBJECT
    : ERROR_CODES.SKILL_TEST_CASE_INVALID;
  throw createError(400, code, {
    index,
    position: Number.isInteger(index) ? index + 1 : undefined,
    field,
  });
}

module.exports = { TEST_CASE, assertTestCases, isPlainObject };
