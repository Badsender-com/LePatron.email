'use strict';

// Turning the base image by any angle (ADR 0033): the saved area becomes the
// smallest rectangle that holds the turned image, and the image is turned about
// its middle, which is the middle of that rectangle. The angle is one value,
// always worked out from the image as it was before it was turned, which is
// what lets it be changed again and again without the area growing each time.

/**
 * An angle as the session keeps it: between −180 and 180, to a tenth of a
 * degree, and no −0.
 * @param {number} degrees
 * @returns {number}
 */
function normalize(degrees) {
  if (typeof degrees !== 'number' || !Number.isFinite(degrees)) {
    throw new RangeError('an angle is a number of degrees');
  }
  let angle = ((degrees % 360) + 360) % 360;
  if (angle > 180) angle -= 360;
  return Math.round(angle * 10) / 10 + 0;
}

/**
 * Where an image of this size goes when it is turned.
 * @param {number} width
 * @param {number} height
 * @param {number} degrees
 * @returns {{width: number, height: number, matrix: number[]}} the size of the
 *   saved area, and the matrix (see matrix.js) taking a point of the image as it
 *   was to the same point turned
 */
function frameFor(width, height, degrees) {
  const radians = (degrees * Math.PI) / 180;
  const cos = Math.cos(radians);
  const sin = Math.sin(radians);
  const grown = {
    width: Math.round(Math.abs(width * cos) + Math.abs(height * sin)),
    height: Math.round(Math.abs(width * sin) + Math.abs(height * cos)),
  };
  // about the middle of the image, to the middle of the saved area
  const from = [width / 2, height / 2];
  const to = [grown.width / 2, grown.height / 2];
  return {
    ...grown,
    matrix: [
      cos,
      sin,
      -sin,
      cos,
      to[0] - (cos * from[0] - sin * from[1]),
      to[1] - (sin * from[0] + cos * from[1]),
    ],
  };
}

/**
 * The angle becomes the image: whatever is done next to the image is done to it
 * as it is, and there is no earlier image to go back to. Changes the state it
 * is given.
 * @param {{tilt: number, tiltFrom: object|null}} state
 */
function settle(state) {
  state.tilt = 0;
  state.tiltFrom = null;
  return state;
}

module.exports = { normalize, frameFor, settle };
