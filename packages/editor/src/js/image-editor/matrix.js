'use strict';

// Where the source image lands in the saved one (ADR 0033).
//
// A matrix [a, b, c, d, e, f] takes a point (x, y) of the source to
// (a·x + c·y + e, b·x + d·y + f) of the saved image: the convention of the
// canvas, so that what is drawn is this very matrix. Every action of the
// session (turn, mirror, resize, crop) is one more transformation applied
// after the ones before it, which is what lets them be made in any order and
// still mean what they say: a crop is made on the image as it is turned, a
// turn on the image as it is cropped.

const IDENTITY = Object.freeze([1, 0, 0, 1, 0, 0]);

// -0 and 0 are two numbers for the tests, and one for the eye
const clean = (value) => value + 0;

/**
 * Where the matrix takes a point.
 * @param {number[]} m
 * @param {[number, number]} point
 * @returns {[number, number]}
 */
function apply(m, [x, y]) {
  return [clean(m[0] * x + m[2] * y + m[4]), clean(m[1] * x + m[3] * y + m[5])];
}

/**
 * `first`, then `next` on what it gives.
 * @param {number[]} first
 * @param {number[]} next
 * @returns {number[]}
 */
function then(first, next) {
  return [
    next[0] * first[0] + next[2] * first[1],
    next[1] * first[0] + next[3] * first[1],
    next[0] * first[2] + next[2] * first[3],
    next[1] * first[2] + next[3] * first[3],
    next[0] * first[4] + next[2] * first[5] + next[4],
    next[1] * first[4] + next[3] * first[5] + next[5],
  ].map(clean);
}

/**
 * A quarter turn of the saved image, about its middle. The image has the size
 * it has now, and has the swapped one afterwards.
 * @param {number[]} m where the source is now
 * @param {{width: number, height: number}} size the saved image, as it is now
 * @param {1|-1} direction 1 to the right (clockwise), -1 to the left
 */
function quarterTurn(m, { width, height }, direction) {
  const turn =
    direction > 0
      ? [0, 1, -1, 0, height, 0] // (x, y) → (height − y, x)
      : [0, -1, 1, 0, 0, width]; // (x, y) → (y, width − x)
  return then(m, turn);
}

/**
 * A mirror of the saved image: 'x' left to right, 'y' top to bottom.
 * @param {number[]} m
 * @param {{width: number, height: number}} size
 * @param {'x'|'y'} axis
 */
function mirror(m, { width, height }, axis) {
  return then(m, axis === 'x' ? [-1, 0, 0, 1, width, 0] : [1, 0, 0, -1, 0, height]);
}

/** A stretch from the top-left corner of the saved image. */
function scale(m, x, y) {
  return then(m, [x, 0, 0, y, 0, 0]);
}

/** The source moved under the frame: a crop at (x, y) is a move by (−x, −y). */
function translate(m, x, y) {
  return then(m, [1, 0, 0, 1, x, y]);
}

/**
 * The matrix that undoes another: `then(m, invert(m))` is the identity.
 * @param {number[]} m
 * @returns {number[]}
 */
function invert(m) {
  const det = m[0] * m[3] - m[1] * m[2];
  if (!det) throw new RangeError('this matrix cannot be undone');
  return [
    m[3] / det,
    -m[1] / det,
    -m[2] / det,
    m[0] / det,
    (m[2] * m[5] - m[3] * m[4]) / det,
    (m[1] * m[4] - m[0] * m[5]) / det,
  ].map(clean);
}

/**
 * How much the matrix stretches the source along its own sides, whatever it
 * has been turned or mirrored: 1 is its pixels one for one, over 1 blurs it.
 * @returns {{x: number, y: number}}
 */
function scaleOf(m) {
  return { x: Math.hypot(m[0], m[1]), y: Math.hypot(m[2], m[3]) };
}

module.exports = {
  IDENTITY,
  apply,
  then,
  quarterTurn,
  mirror,
  scale,
  translate,
  invert,
  scaleOf,
};
