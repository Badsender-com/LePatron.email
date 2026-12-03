'use strict';

const ColorField = require('./color-field');
const { GROUPS, familiesOf } = require('../../../image-editor/fonts');
const template = require('./text-options.template.js');

// A colour dragged through the picker is one colour chosen, not a hundred: the
// session is told when the user has stopped for a moment
const COLOR_SETTLES_AFTER = 300;

/**
 * The options of the text tool (ADR 0033). It shows the text it is given and
 * tells what the user asked for: `add`, `text` (the words), and `style` (a
 * part of the style, as the session takes it).
 */
module.exports = {
  template,
  components: { ColorField },
  props: {
    // the text selected, or null
    layer: { type: Object, default: null },
    messages: { type: Object, required: true },
  },
  data: () => ({
    aligns: ['left', 'center', 'right'],
    // the fonts, by style
    groups: GROUPS.map((id) => ({ id, families: familiesOf(id) })),
  }),
  beforeDestroy() {
    this.settleColor();
  },
  methods: {
    sizeTo(event) {
      const value = Number(event.target.value);
      if (!Number.isFinite(value) || value < 1) {
        // not a size: the field goes back to the one there is
        event.target.value = this.layer.fontSize;
        return;
      }
      this.$emit('style', { fontSize: value });
    },
    colorTo(color) {
      this.pendingColor = color;
      this.pendingId = this.layer.id;
      clearTimeout(this.colorTimer);
      this.colorTimer = setTimeout(this.settleColor, COLOR_SETTLES_AFTER);
    },
    settleColor() {
      clearTimeout(this.colorTimer);
      if (!this.pendingColor) return;
      const color = this.pendingColor;
      this.pendingColor = null;
      this.$emit('style', { color }, this.pendingId);
    },
  },
};
