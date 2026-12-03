'use strict';

const ColorField = require('./color-field');
const colorSettle = require('./color-settle');
const template = require('./background-options.template.js');

/**
 * The options of the background tool (ADR 0033). It shows the colour it is
 * given, or none, and tells what the user asked for: `style` with `{ color }`,
 * a colour, or null to take the background off.
 */
module.exports = {
  template,
  mixins: [colorSettle],
  components: { ColorField },
  props: {
    // the background colour, or null
    background: { type: String, default: null },
    messages: { type: Object, required: true },
  },
};
