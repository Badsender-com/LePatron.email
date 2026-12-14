'use strict';

const { MAX_PITCH_LENGTH } = require('../../../shared/ai-skill/constants.js');

/**
 * What a skill or an expertise is for, one sentence written for a person;
 * required to open it to every company (ADR 0031). Not the description,
 * which tells an assistant when to use it.
 */
const pitchField = {
  pitch: {
    type: String,
    default: '',
    trim: true,
    maxlength: MAX_PITCH_LENGTH,
  },
};

module.exports = { pitchField };
