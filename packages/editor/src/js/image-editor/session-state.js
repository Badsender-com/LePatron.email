'use strict';

// What an editing session starts from (ADR 0033): the image as it was opened,
// with nothing done to it. Everything an action can change is here, and everything
// undo gives back; `reset` goes back to it.

const matrix = require('./matrix');
const corners = require('./corners');
const adjust = require('./adjust');

/**
 * @param {{width: number, height: number}} source the image that is opened
 */
function openedState({ width, height }) {
  return {
    width,
    height,
    rotation: 0,
    flipX: false,
    flipY: false,
    matrix: [...matrix.IDENTITY],
    // the angle the base image is turned by, and the image as it was before
    // it (null when it is not turned): see tilt.js
    tilt: 0,
    tiltFrom: null,
    // black and white, brightness and contrast of the base image
    adjustments: { ...adjust.NONE },
    // a colour behind everything, or none
    background: null,
    // what is done to the base image itself
    base: { corners: corners.square(), shadow: null },
    // what is stacked above the image, from the back to the front
    layers: [],
  };
}

module.exports = { openedState };
