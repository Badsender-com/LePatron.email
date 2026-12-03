'use strict';

const template = require('./transform-options.template.js');

/**
 * The options of the transform tool (ADR 0033). It tells what the user asked
 * for: `rotate` (a number of degrees, to the right when positive) and
 * `mirror` ('x' left to right, 'y' top to bottom).
 */
module.exports = {
  template,
  props: { messages: { type: Object, required: true } },
};
