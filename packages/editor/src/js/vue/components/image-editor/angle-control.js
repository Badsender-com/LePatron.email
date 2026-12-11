'use strict';

const template = require('./angle-control.template.js');

/**
 * An angle of the image editor (ADR 0033). It shows the angle it is given and
 * tells what the user asked for: `commit` (an angle chosen: a value typed, or
 * the angle taken off, which is 0).
 */
module.exports = {
  template,
  props: {
    // the angle, in degrees
    value: { type: Number, required: true },
    // what is turned, "Rotation of the image": the name of the control
    label: { type: String, required: true },
    // whether the name is written beside the field; it is its accessible name
    // and its tooltip either way
    showLabel: { type: Boolean, default: true },
    min: { type: Number, default: -180 },
    max: { type: Number, default: 180 },
    messages: { type: Object, required: true },
  },
  methods: {
    fieldTo(event) {
      const typed = event.target.value.trim();
      const angle = Number(typed);
      if (typed === '' || !Number.isFinite(angle)) {
        // not an angle: the field goes back to the one there is
        event.target.value = this.value;
        return;
      }
      this.$emit('commit', angle);
    },
  },
};
