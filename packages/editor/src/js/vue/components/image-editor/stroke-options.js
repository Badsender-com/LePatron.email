'use strict';

const ColorField = require('./color-field');
const template = require('./stroke-options.template.js');

// A colour dragged through the picker is one colour chosen: the outline is
// given when the user has stopped for a moment
const COLOR_SETTLES_AFTER = 300;
const FIRST_COLOR = '#000000';
const FIRST_WIDTH = 2;

/**
 * The outline of a text or a shape (ADR 0033), as the second level of the
 * options of a tool. It shows the outline it is given and tells what the user
 * asked for: `stroke`, `{ color, width }`, with the id of the layer it was
 * meant for, which is not the selected one when the user moved on before the
 * colour settled. A width of 0 is no outline.
 */
module.exports = {
  template,
  components: { ColorField },
  props: {
    // the layer that has the outline
    layer: { type: Object, required: true },
    label: { type: String, required: true },
    messages: { type: Object, required: true },
  },
  computed: {
    color() {
      return this.layer.stroke ? this.layer.stroke.color : FIRST_COLOR;
    },
    width() {
      return this.layer.stroke ? this.layer.stroke.width : 0;
    },
  },
  beforeDestroy() {
    this.settle();
  },
  methods: {
    colorTo(color) {
      this.pending = { color, id: this.layer.id };
      clearTimeout(this.timer);
      this.timer = setTimeout(this.settle, COLOR_SETTLES_AFTER);
    },
    settle() {
      clearTimeout(this.timer);
      if (!this.pending) return;
      const { color, id } = this.pending;
      this.pending = null;
      // a colour chosen with no outline gives it the width to be seen
      this.$emit('stroke', { color, width: this.width || FIRST_WIDTH }, id);
    },
    widthTo(event) {
      const value = Number(event.target.value);
      if (event.target.value.trim() === '' || !Number.isFinite(value) || value < 0) {
        event.target.value = this.width;
        return;
      }
      this.$emit('stroke', { color: this.color, width: value }, this.layer.id);
    },
  },
};
