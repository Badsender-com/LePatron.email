'use strict';

const {
  MAX_FIELDS,
  MAX_FIELD_LENGTH,
  MAX_PATH_LENGTH,
  MAX_BLOCK_ID_LENGTH,
} = require('../text-correction/correction-limits.js');

/**
 * What a rephrasing may ask and carry (ADR 0043). One declaration for the
 * route, which refuses more, the skill's contract and the editor.
 */

// In the order the panel lists them, by family.
const ORIENTATION_FAMILIES = Object.freeze({
  clarity: Object.freeze(['plain-language', 'shorter', 'longer']),
  tone: Object.freeze([
    'punchier',
    'diplomatic',
    'formal',
    'warmer',
    'playful',
  ]),
  angle: Object.freeze(['reader-experience', 'reader-benefit', 'educational']),
});
const ORIENTATIONS = Object.freeze(Object.values(ORIENTATION_FAMILIES).flat());

// A block is rewritten in one answer: much less than what is only corrected.
const MAX_TOTAL_LENGTH = 15000;
const MAX_INSTRUCTION_LENGTH = 1000;
const MAX_ANSWER_LENGTH = 1000;
const MAX_QUESTION_LENGTH = 300;
const MAX_QUESTIONS = 3;
// The versions already seen that « Proposer d'autres » sends back.
const MAX_AVOID = 12;
// A field to choose among, a block to read whole.
const FIELD_VERSIONS = 3;
const BLOCK_VERSIONS = 1;

module.exports = {
  ORIENTATION_FAMILIES,
  ORIENTATIONS,
  MAX_FIELDS,
  MAX_FIELD_LENGTH,
  MAX_PATH_LENGTH,
  MAX_BLOCK_ID_LENGTH,
  MAX_TOTAL_LENGTH,
  MAX_INSTRUCTION_LENGTH,
  MAX_ANSWER_LENGTH,
  MAX_QUESTION_LENGTH,
  MAX_QUESTIONS,
  MAX_AVOID,
  FIELD_VERSIONS,
  BLOCK_VERSIONS,
};
