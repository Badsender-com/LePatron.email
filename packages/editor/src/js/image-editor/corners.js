'use strict';

// The rounded corners of the base image, of an added image and of a rectangle
// (ADR 0033): a radius in px of the saved image for each of the four corners,
// never more than half the shortest side. Plain functions of plain data, so
// that the session and its tests share one answer.

const NAMES = ['topLeft', 'topRight', 'bottomRight', 'bottomLeft'];

const square = () => ({
  topLeft: 0,
  topRight: 0,
  bottomRight: 0,
  bottomLeft: 0,
});

/** The largest radius a box of this size can have: half its shortest side. */
const maxRadius = (width, height) => Math.floor(Math.min(width, height) / 2);

/**
 * The corners a value asks for: one number for the four of them, or an object
 * with the corners to change, the others staying as they are. Whole pixels,
 * and no more than the cap.
 * @param {number|Object<string, number>} value
 * @param {Object<string, number>} current
 * @param {number} max
 */
function resolve(value, current, max) {
  const asked =
    typeof value === 'number'
      ? Object.fromEntries(NAMES.map((name) => [name, value]))
      : value;
  if (!asked || typeof asked !== 'object') {
    throw new RangeError('corners are a radius in px, or one for each corner');
  }
  const next = { ...current };
  Object.keys(asked).forEach((name) => {
    if (!NAMES.includes(name)) throw new RangeError(`there is no corner ${name}`);
    const radius = asked[name];
    if (!Number.isFinite(radius) || radius < 0) {
      throw new RangeError('a radius is a number of px, not under 0');
    }
    next[name] = Math.min(Math.round(radius), max);
  });
  return next;
}

/** The corners, none above the cap. */
function capped(corners, max) {
  return Object.fromEntries(
    NAMES.map((name) => [name, Math.min(corners[name], max)])
  );
}

/**
 * The corners after the image they belong to was turned a quarter: each goes
 * to the next corner clockwise when it was turned to the right.
 * @param {1|-1} direction
 */
function turned(corners, direction) {
  const at = (name, step) =>
    NAMES[(NAMES.indexOf(name) + step + NAMES.length) % NAMES.length];
  return Object.fromEntries(
    NAMES.map((name) => [at(name, direction), corners[name]])
  );
}

/** The corners after the image was mirrored: 'x' left to right, 'y' top to bottom. */
function mirrored(corners, axis) {
  const swap =
    axis === 'x'
      ? { topLeft: 'topRight', topRight: 'topLeft', bottomLeft: 'bottomRight', bottomRight: 'bottomLeft' }
      : { topLeft: 'bottomLeft', bottomLeft: 'topLeft', topRight: 'bottomRight', bottomRight: 'topRight' };
  return Object.fromEntries(NAMES.map((name) => [swap[name], corners[name]]));
}

/** The corners of a box stretched: a radius is a size, and grows with it. */
const scaled = (corners, factor) =>
  Object.fromEntries(NAMES.map((name) => [name, Math.round(corners[name] * factor)]));

/**
 * A state with every radius brought back under the cap of its box, after the
 * image or a layer changed size. Changes the state it is given.
 * @param {{width: number, height: number, base: object, layers: object[]}} state
 */
function capAll(state) {
  state.base.corners = capped(
    state.base.corners,
    maxRadius(state.width, state.height)
  );
  state.layers.forEach((layer) => {
    if (layer.corners) {
      layer.corners = capped(layer.corners, maxRadius(layer.width, layer.height));
    }
  });
  return state;
}

/** Whether any corner is rounded: whether the box has transparent corners. */
const isRounded = (corners) => NAMES.some((name) => corners[name] > 0);

module.exports = {
  NAMES,
  square,
  maxRadius,
  resolve,
  capped,
  turned,
  mirrored,
  scaled,
  capAll,
  isRounded,
};
