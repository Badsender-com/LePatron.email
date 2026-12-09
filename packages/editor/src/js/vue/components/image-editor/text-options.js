'use strict';

const ColorField = require('./color-field');
const { GROUPS, familiesOf } = require('../../../image-editor/fonts');
const colorSettle = require('./color-settle');
const template = require('./text-options.template.js');

/**
 * The options of the text tool (ADR 0033). It shows the text it is given and
 * tells what the user asked for: `add`, `text` (the words), `style` (a part of
 * the style, as the session takes it) and `box` (take the room the words need).
 */
module.exports = {
  template,
  mixins: [colorSettle],
  components: { ColorField, StrokeOptions: require('./stroke-options') },
  props: {
    // the text selected, or null
    layer: { type: Object, default: null },
    messages: { type: Object, required: true },
  },
  data: () => ({
    // the second level of options, which the bar has no room for
    more: false,
    aligns: ['left', 'center', 'right'],
    verticals: ['top', 'middle', 'bottom'],
    // the fonts, by style
    groups: GROUPS.map((id) => ({ id, families: familiesOf(id) })),
  }),
  computed: {
    // what the button says it does: where the text is now, and that it changes
    valignTitle() {
      const { messages, layer } = this;
      return `${messages.editor_text_valign} : ${
        messages[`editor_text_valign_${layer.verticalAlign}`]
      }`;
    },
  },
  methods: {
    // One button for the three places: each click is the next one, top, middle,
    // bottom, then top again
    nextVerticalAlign() {
      const at = this.verticals.indexOf(this.layer.verticalAlign);
      const next = this.verticals[(at + 1) % this.verticals.length];
      this.$emit('style', { verticalAlign: next });
    },
    // a number of the second level, put back to the one there is when it is none
    numberTo(name, event, min) {
      const value = Number(event.target.value);
      if (event.target.value.trim() === '' || !Number.isFinite(value) || value < min) {
        event.target.value = this.layer[name];
        return;
      }
      this.$emit('style', { [name]: value });
    },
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
