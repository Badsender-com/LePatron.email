'use strict';

const picker = require('../../../image-editor/color-picker');
const { normalizeColor, isOpaque } = require('../../../image-editor/color');
const template = require('./color-field.template.js');

// What shows through a colour that is not opaque: the squares of a checkerboard
const CHECKERBOARD =
  'repeating-conic-gradient(#cfd4da 0% 25%, #ffffff 0% 50%)';

/**
 * The control a tool of the image editor puts in its options to take a colour
 * (ADR 0033): a swatch that opens the editor's own picker, with the company's
 * colours, and gives the colour back through `input` as `#rrggbb`, or `#rrggbbaa` when the
 * picker's opacity is under 1, so that it
 * works with v-model. With no picker to open it is the browser's colour field.
 */
module.exports = {
  template,
  props: {
    // the colour the tool has, in any form; none is an empty swatch
    value: { type: String, default: null },
    // what it colours, "Text colour": the name of the control
    label: { type: String, required: true },
    disabled: { type: Boolean, default: false },
  },
  computed: {
    color() {
      return normalizeColor(this.value);
    },
    // A colour that is not opaque is drawn over the checkerboard, so that it
    // reads as the colour it is, and not as a flat one
    swatchStyle() {
      if (!this.color) return {};
      if (isOpaque(this.color)) return { backgroundColor: this.color };
      return {
        backgroundImage: `linear-gradient(${this.color}, ${this.color}), ${CHECKERBOARD}`,
        backgroundSize: '100% 100%, 10px 10px',
      };
    },
    // a colour field cannot be empty: it opens on black
    nativeValue() {
      // the browser's field has no opacity: it takes the six digits
      return this.color ? this.color.slice(0, 7) : '#000000';
    },
  },
  methods: {
    open() {
      const opened = picker.open({
        anchor: this.$refs.swatch,
        color: this.color,
        onChange: (color) => this.$emit('input', color),
      });
      if (!opened) this.$refs.native.click();
    },
    onNative(event) {
      const color = normalizeColor(event.target.value);
      if (color) this.$emit('input', color);
    },
  },
};
