'use strict';

const template = require('./crop-options.template.js');

/**
 * The options of the crop tool (ADR 0033). It shows the selection it is given
 * and tells what the user asked for: `ratio` (one of the ratios), `orientation`
 * (the switch), `size` (a side and the event of the field that was typed in),
 * `apply` and `cancel`.
 */
module.exports = {
  template,
  props: {
    // the selection being drawn
    crop: { type: Object, required: true },
    // the ratios there are, 'free' first
    ratios: { type: Array, required: true },
    messages: { type: Object, required: true },
  },
  methods: {
    ratioLabel(ratio) {
      return ratio === 'free' ? this.messages.editor_ratio_free : ratio;
    },
  },
};
