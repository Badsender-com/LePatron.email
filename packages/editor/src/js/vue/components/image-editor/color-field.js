'use strict';

const picker = require('../../../image-editor/color-picker');
const { normalizeColor, isOpaque } = require('../../../image-editor/color');
const template = require('./color-field.template.js');

// What shows through a colour that is not opaque: the squares of a checkerboard
// `#rrggbb`, and `#rrggbbaa`
const HEX6_LENGTH = 7;
const HEX8_LENGTH = 9;

const CHECKERBOARD =
  'repeating-conic-gradient(#cfd4da 0% 25%, #ffffff 0% 50%)';

/**
 * The control that takes a colour (ADR 0033): a swatch that opens the editor's
 * own picker, with the company's colours, and gives the colour back through
 * `input`, so that it works with v-model. With no picker to open it is the
 * browser's colour field.
 *
 * Shared by the tools of the image editor, which take `#rrggbb` or `#rrggbbaa`
 * (an opacity under 1), and by the block builder's settings panel, which takes
 * `#rrggbb` only (`opaque`).
 */
module.exports = {
  template,
  props: {
    // the colour the tool has, in any form; none is an empty swatch
    value: { type: String, default: null },
    // what it colours, "Text colour": the name of the control
    label: { type: String, required: true },
    disabled: { type: Boolean, default: false },
    // on the swatch, for a <label for> in the panel the field sits in
    id: { type: String, default: null },
    // gives every colour back as `#rrggbb`, whatever opacity the picker is on:
    // for a colour that goes into an email, where eight digits are not read
    // by every client (the block builder's)
    opaque: { type: Boolean, default: false },
  },
  computed: {
    color() {
      return normalizeColor(this.value);
    },
    // The colour is said, not only shown: a screen reader has no other way to
    // know it, and a white swatch on a white panel shows next to nothing
    name() {
      return this.color ? `${this.label} (${this.color})` : this.label;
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
      return this.color ? this.color.slice(0, HEX6_LENGTH) : '#000000';
    },
  },
  methods: {
    open() {
      const opened = picker.open({
        anchor: this.$refs.swatch,
        color: this.color,
        onChange: (color) => this.emit(color),
      });
      if (!opened) this.$refs.native.click();
    },
    onNative(event) {
      const color = normalizeColor(event.target.value);
      if (color) this.emit(color);
    },
    emit(color) {
      if (!this.opaque) {
        this.$emit('input', color);
        return;
      }
      // An opacity of 0 (#rrggbb00, `transparent` among them) would come out
      // as a flat colour nobody chose: black, for `transparent`
      if (color.length === HEX8_LENGTH && color.endsWith('00')) return;
      this.$emit('input', color.slice(0, HEX6_LENGTH));
    },
  },
};
