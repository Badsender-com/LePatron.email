'use strict';

const picker = require('../../../image-editor/color-picker');
const { normalizeColor } = require('../../../image-editor/color');
const template = require('./color-field.template.js');

/**
 * The control a tool of the image editor puts in its options to take a colour
 * (ADR 0033): a swatch that opens the editor's own picker, with the company's
 * colours, and gives the colour back through `input` as `#rrggbb`, so that it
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
    swatchStyle() {
      return this.color ? { backgroundColor: this.color } : {};
    },
    // a colour field cannot be empty: it opens on black
    nativeValue() {
      return this.color || '#000000';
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
