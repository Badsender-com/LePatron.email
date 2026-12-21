'use strict';

// The drop shadow of the base image and of every layer (ADR 0033): a colour,
// an offset to the right and to the bottom, and a blur, all in px of the saved
// image. Plain functions of plain data, so that the session and the canvas share
// one answer about how much room a shadow takes.

const { normalizeColor } = require('./color');

// no one needs a shadow that reaches further, and a bound keeps a typo from
// making a saved image the size of a wall
const MAX_OFFSET = 500;
const MAX_BLUR = 300;

const NONE = Object.freeze({ left: 0, top: 0, right: 0, bottom: 0 });

// A number of px: a size under the least it can be is refused when it is one
// that has no sense (a blur under nothing), and cut to the bounds otherwise
const whole = (value, name, min, max, strict = false) => {
  if (!Number.isFinite(value) || (strict && value < min)) {
    throw new RangeError(`the ${name} of a shadow is a number of px`);
  }
  return Math.min(Math.max(Math.round(value), min), max);
};

/**
 * A shadow as the session keeps it: the colour as #rrggbb, whole pixels, and
 * within bounds. Null is no shadow.
 * @param {{color: string, offsetX: number, offsetY: number, blur: number}|null} value
 * @returns {{color: string, offsetX: number, offsetY: number, blur: number}|null}
 */
function normalize(value) {
  if (value === null) return null;
  if (!value || typeof value !== 'object') {
    throw new RangeError('a shadow has a colour, an offset and a blur');
  }
  const color = normalizeColor(value.color);
  if (!color) throw new RangeError(`${value.color} is not a colour`);
  return {
    color,
    offsetX: whole(value.offsetX, 'horizontal offset', -MAX_OFFSET, MAX_OFFSET),
    offsetY: whole(value.offsetY, 'vertical offset', -MAX_OFFSET, MAX_OFFSET),
    blur: whole(value.blur, 'blur', 0, MAX_BLUR, true),
  };
}

/**
 * The room a shadow takes past the edges of what casts it: the blur reaches that
 * far, and the offset pushes it from the one side to the other.
 * @returns {{left: number, top: number, right: number, bottom: number}}
 */
function margin(shadow) {
  if (!shadow) return { ...NONE };
  const { offsetX, offsetY, blur } = shadow;
  return {
    left: Math.max(blur - offsetX, 0),
    top: Math.max(blur - offsetY, 0),
    right: Math.max(blur + offsetX, 0),
    bottom: Math.max(blur + offsetY, 0),
  };
}

/** Whether there is any room at all. */
const takesRoom = ({ left, top, right, bottom }) =>
  left + top + right + bottom > 0;

/** A shadow of what was stretched: its offset and its blur are sizes, and grow with it. */
function scaled(shadow, factor) {
  if (!shadow) return null;
  return {
    ...shadow,
    offsetX: Math.round(shadow.offsetX * factor),
    offsetY: Math.round(shadow.offsetY * factor),
    blur: Math.round(shadow.blur * factor),
  };
}

module.exports = { normalize, margin, takesRoom, scaled, MAX_OFFSET, MAX_BLUR };
