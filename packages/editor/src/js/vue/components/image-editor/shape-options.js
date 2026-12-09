'use strict';

const ColorField = require('./color-field');
const colorSettle = require('./color-settle');
const template = require('./shape-options.template.js');

/**
 * The options of the shape tool (ADR 0033). It shows the shape it is given and
 * tells what the user asked for: `add` ('rectangle' or 'ellipse') and `style`
 * (its colour).
 */
module.exports = {
  template,
  mixins: [colorSettle],
  components: { ColorField, StrokeOptions: require('./stroke-options') },
  data: () => ({ more: false }),
  props: {
    // the shape selected, or null
    layer: { type: Object, default: null },
    messages: { type: Object, required: true },
  },
};
