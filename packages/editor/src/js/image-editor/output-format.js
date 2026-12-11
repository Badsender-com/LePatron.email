'use strict';

// What type the saved copy has (ADR 0033). A JPEG or a WebP source is saved as
// it is, re-encoded with a quality; a PNG stays a PNG. Unless the edit leaves
// part of the saved area empty, which a JPEG cannot keep: the copy is then a PNG,
// its label has the extension of one, and the user is told why.

const matrix = require('./matrix');
const corners = require('./corners');
const shadow = require('./shadow');
const { isOpaque } = require('./color');

// Formats that are re-encoded with a quality setting. Anything else is saved
// as a PNG, so that transparency survives the round trip.
const LOSSY_MIME_TYPES = ['image/jpeg', 'image/webp'];
const LOSSY_QUALITY = 0.85;

// A fraction of a pixel is no gap: the saved area is whole pixels, the image
// that is turned or stretched is not
const TOLERANCE = 0.5;

/**
 * Whether the base image fills the whole saved area: the four corners of the
 * area, taken back to the source image, all lie inside it.
 * @param {{width: number, height: number, matrix: number[]}} state
 * @param {{width: number, height: number}} source the image as it was opened
 */
function fillsSavedArea({ width, height, matrix: placed }, source) {
  const back = matrix.invert(placed);
  return [
    [0, 0],
    [width, 0],
    [width, height],
    [0, height],
  ].every((corner) => {
    const [x, y] = matrix.apply(back, corner);
    return (
      x >= -TOLERANCE &&
      y >= -TOLERANCE &&
      x <= source.width + TOLERANCE &&
      y <= source.height + TOLERANCE
    );
  });
}

/**
 * Whether the saved copy has empty parts: rounded corners on the base image, or
 * an image that is turned and does not fill what it was turned in, or the room
 * the shadow of the base image takes past it. What lies on the image (a layer,
 * whatever its corners or shape) cannot make it empty, and a background colour
 * fills what would be.
 */
const needsTransparency = (state, source) =>
  !(state.background && isOpaque(state.background)) &&
  (corners.isRounded(state.base.corners) ||
    shadow.takesRoom(shadow.margin(state.base.shadow)) ||
    !fillsSavedArea(state, source));

// `photo (2).jpg` is `photo (2).png`; a label with no extension gets one
const withPngExtension = (label) =>
  /\.[A-Za-z0-9]+$/.test(label)
    ? label.replace(/\.[A-Za-z0-9]+$/, '.png')
    : `${label}.png`;

/**
 * The type, the label and the quality of the saved copy.
 * @param {{mimeType: string, label: string}} opened the file the image comes from
 * @param {object} state the state of the image
 * @param {{width: number, height: number}} source the image as it was opened
 * @returns {{mimeType: string, label: string, quality?: number, changedForTransparency: boolean}}
 */
function savedFormat({ mimeType, label }, state, source) {
  const lossy = LOSSY_MIME_TYPES.includes(mimeType);
  if (lossy && needsTransparency(state, source)) {
    return {
      mimeType: 'image/png',
      label: withPngExtension(label),
      changedForTransparency: true,
    };
  }
  return {
    mimeType: lossy ? mimeType : 'image/png',
    label,
    ...(lossy ? { quality: LOSSY_QUALITY } : {}),
    changedForTransparency: false,
  };
}

/**
 * What saving writes: the state of the image with the size of the saved area,
 * which the shadow of the base image makes larger than the image (`frame`) by
 * `margin`, and the type, label and quality of the copy.
 * @param {object} state a copy of the state of the image
 * @param {{mimeType: string, label: string}} opened the file the image comes from
 * @param {{width: number, height: number}} source the image as it was opened
 */
function savedOutput(state, opened, source) {
  const room = shadow.margin(state.base.shadow);
  return {
    ...state,
    frame: { width: state.width, height: state.height },
    width: state.width + room.left + room.right,
    height: state.height + room.top + room.bottom,
    margin: room,
    ...savedFormat(opened, state, source),
  };
}

module.exports = { savedFormat, savedOutput, needsTransparency, LOSSY_QUALITY };
