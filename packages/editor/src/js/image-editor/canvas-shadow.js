'use strict';

// A shadow as Konva takes it (ADR 0033): the colour, the offsets and the blur
// the session keeps, in px of the saved image, which Konva scales to the zoom.

/**
 * @param {{color: string, offsetX: number, offsetY: number, blur: number}|null} given
 * @returns {object} the attributes to give a Konva node, none for no shadow
 */
const shadowAttrs = (given) =>
  given
    ? {
        shadowColor: given.color,
        shadowBlur: given.blur,
        shadowOffsetX: given.offsetX,
        shadowOffsetY: given.offsetY,
        shadowOpacity: 1,
      }
    : {};

module.exports = { shadowAttrs };
