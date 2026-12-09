'use strict';

const template = require('./shape-options.template.js');

/**
 * The options of the shape tool (ADR 0033). It shows the shape it is given and
 * tells what the user asked for: `add` ('rectangle' or 'ellipse'). Its colour
 * and outline are options of its layer, in the layers panel.
 */
module.exports = {
  template,
  props: {
    // the shape selected, or null
    layer: { type: Object, default: null },
    messages: { type: Object, required: true },
  },
};
