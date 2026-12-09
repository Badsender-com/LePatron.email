'use strict';

const ColorField = require('./color-field');
const colorSettle = require('./color-settle');
const StrokeOptions = require('./stroke-options');
const template = require('./shape-options.template.js');

/**
 * The options of the shape tool (ADR 0033). It shows the shape it is given and
 * tells what the user asked for: `add` (the kind of shape), `style` (its
 * colour) and `stroke` (its outline).
 */
module.exports = {
  template,
  mixins: [colorSettle],
  components: { ColorField, StrokeOptions },
  data: () => ({
    // what can be added, with its icon
    kinds: [
      ['rectangle', 'lucide-square'],
      ['ellipse', 'lucide-circle'],
      ['line', 'lucide-minus'],
      ['arrow', 'lucide-arrow-right'],
      ['star', 'lucide-star'],
    ],
  }),
  props: {
    // the shape selected, or null
    layer: { type: Object, default: null },
    messages: { type: Object, required: true },
  },
};
