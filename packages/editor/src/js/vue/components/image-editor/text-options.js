'use strict';

const ColorField = require('./color-field');
const { GROUPS, familiesOf } = require('../../../image-editor/fonts');
const template = require('./text-options.template.js');

/**
 * The options of the text tool (ADR 0033). It shows the text it is given and
 * tells what the user asked for: `add`, `text` (the words), `style` (a part of
 * the style, as the session takes it) and `box` (take the room the words need).
 */
module.exports = {
  template,
  components: {},
  props: {
    // the text selected, or null
    layer: { type: Object, default: null },
    messages: { type: Object, required: true },
  },
  data: () => ({
    // the second level of options, which the bar has no room for
    more: false,
    // the fonts, by style
    groups: GROUPS.map((id) => ({ id, families: familiesOf(id) })),
  }),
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
  },
};
