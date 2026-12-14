'use strict';

const adjust = require('../../../image-editor/adjust');
const template = require('./adjust-options.template.js');

/**
 * The options of the adjust tool (ADR 0033). It shows the adjustments it is
 * given and tells what the user asked for: `adjust` with `{ values, live }`
 * (`live` while a slider is dragged, the values it goes through being one step)
 * and `reset`.
 */
module.exports = {
  template,
  props: {
    adjustments: { type: Object, required: true },
    messages: { type: Object, required: true },
  },
  data: () => ({
    sliders: [
      { name: 'brightness', icon: 'sun', min: -1, max: 1, step: 0.01 },
      { name: 'contrast', icon: 'contrast', min: -100, max: 100, step: 1 },
    ],
  }),
  computed: {
    neutral() {
      return adjust.isNeutral(this.adjustments);
    },
  },
  methods: {
    send(name, event, live) {
      this.$emit('adjust', { values: { [name]: Number(event.target.value) }, live });
    },
    // the brightness as a percent, the contrast as it is, both with their sign
    shown(name) {
      const value = Math.round(
        name === 'brightness' ? this.adjustments.brightness * 100 : this.adjustments.contrast
      );
      return value > 0 ? `+${value}` : String(value);
    },
  },
};
