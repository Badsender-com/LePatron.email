'use strict';

const AngleControl = require('./angle-control');
const template = require('./transform-options.template.js');

/**
 * The options of the transform tool (ADR 0033). It shows the angle the image is
 * turned by and tells what the user asked for: `tilt` (an angle, by hand),
 * `rotate` (a number of degrees, to the right when positive) and `mirror` ('x'
 * left to right, 'y' top to bottom).
 */
module.exports = {
  template,
  components: { AngleControl },
  props: {
    // the angle the base image is turned by, in degrees
    tilt: { type: Number, default: 0 },
    messages: { type: Object, required: true },
  },
};
