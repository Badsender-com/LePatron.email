'use strict';

// What black and white, brightness and contrast do to the base image (ADR 0033):
// the values the session keeps, and what they make of the pixels of a canvas.
// Plain functions, so that the session and its tests share one answer, and the
// canvas only has to hand over its pixels. Blur, pixelation and inversion are not
// adjustments of the editor.

// the adjustments, in the order they are offered and applied
const NAMES = ['grayscale', 'brightness', 'contrast'];

const NONE = Object.freeze({ grayscale: false, brightness: 0, contrast: 0 });

const RANGES = {
  // from darkest to lightest, in shares of the whole range of a channel
  brightness: { min: -1, max: 1, round: (v) => Math.round(v * 100) / 100 },
  // from flattest to harshest, in percent
  contrast: { min: -100, max: 100, round: Math.round },
};

/**
 * The adjustments the values ask for, the ones not named staying as they are.
 * @param {Object<string, boolean|number>} values
 * @param {{grayscale: boolean, brightness: number, contrast: number}} current
 * @returns {{grayscale: boolean, brightness: number, contrast: number}}
 */
function resolve(values, current) {
  const next = { ...current };
  Object.keys(values).forEach((name) => {
    if (!NAMES.includes(name)) {
      throw new RangeError(`there is no adjustment ${name}`);
    }
    const value = values[name];
    if (name === 'grayscale') {
      if (typeof value !== 'boolean') {
        throw new RangeError('black and white is on or off');
      }
      next.grayscale = value;
      return;
    }
    const { min, max, round } = RANGES[name];
    if (!Number.isFinite(value) || value < min || value > max) {
      throw new RangeError(`${name} is a number from ${min} to ${max}`);
    }
    next[name] = round(value) + 0;
  });
  return next;
}

/** Whether the adjustments change nothing. */
const isNeutral = ({ grayscale, brightness, contrast }) =>
  !grayscale && brightness === 0 && contrast === 0;

/**
 * Applies the adjustments to pixels, in place: black and white first, then the
 * brightness, then the contrast. The transparency is left as it is.
 * @param {Uint8ClampedArray} data red, green, blue and alpha of each pixel
 * @param {{grayscale: boolean, brightness: number, contrast: number}} adjustments
 */
function apply(data, { grayscale, brightness, contrast }) {
  const lift = brightness * 255;
  // the same square as Konva's own contrast, so the two agree
  const spread = ((contrast + 100) / 100) ** 2;
  for (let i = 0; i < data.length; i += 4) {
    if (data[i + 3] !== 0) {
      let red = data[i];
      let green = data[i + 1];
      let blue = data[i + 2];
      if (grayscale) {
        // light is mostly green, and least blue
        red = 0.299 * red + 0.587 * green + 0.114 * blue;
        green = red;
        blue = red;
      }
      const channels = [red, green, blue].map((value) => {
        const lifted = value + lift;
        return ((lifted / 255 - 0.5) * spread + 0.5) * 255;
      });
      [data[i], data[i + 1], data[i + 2]] = channels;
    }
  }
}

module.exports = { NAMES, NONE, resolve, isNeutral, apply };
