'use strict';

const ColorField = require('./color-field');
const colorSettle = require('./color-settle');
const StrokeOptions = require('./stroke-options');
const { MIN_STAR_POINTS, MAX_STAR_POINTS } = require('../../../image-editor/shape-geometry');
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
    min: MIN_STAR_POINTS,
    max: MAX_STAR_POINTS,
    // what can be added, with its icon
    kinds: [
      ['rectangle', 'lucide-square'],
      ['ellipse', 'lucide-circle'],
      ['arrow', 'lucide-arrow-right'],
      ['star', 'lucide-star'],
    ],
  }),
  methods: {
    // a number of points, put back to the one there is when it is none
    pointsTo(event) {
      const value = Math.round(Number(event.target.value));
      if (event.target.value.trim() === '' || !(value >= MIN_STAR_POINTS && value <= MAX_STAR_POINTS)) {
        event.target.value = this.layer.points;
        return;
      }
      this.$emit('points', value);
    },
  },
  props: {
    // the shape selected, or null
    layer: { type: Object, default: null },
    messages: { type: Object, required: true },
  },
};
