'use strict';

// The rectangle of a crop (ADR 0033): which ratios there are, where a ratio
// starts, and what a rectangle becomes once it has to be inside the image and
// keep its ratio. Plain functions of a frame (the saved image as it is now, in
// px) and a selection, so that the session and its tests share one answer.

// Landscape, as width:height. Portrait is the same ratio turned, which is
// what the orientation switch is for: five choices instead of nine.
const RATIOS = ['free', '1:1', '4:3', '3:2', '16:9'];

const clamp = (value, min, max) => Math.min(Math.max(value, min), max);

/**
 * The width over the height of a ratio, in the orientation asked.
 * @param {string} ratio one of RATIOS but 'free'
 * @param {'landscape'|'portrait'} orientation
 */
function ratioValue(ratio, orientation) {
  const [wide, tall] = ratio.split(':').map(Number);
  return orientation === 'portrait' ? tall / wide : wide / tall;
}

/**
 * The largest selection of a ratio, centred in the frame. A free selection is
 * the whole frame.
 * @param {{width: number, height: number}} frame
 * @param {string} ratio
 * @param {'landscape'|'portrait'} orientation
 */
function largestCentred(frame, ratio, orientation) {
  if (ratio === 'free') {
    return { x: 0, y: 0, width: frame.width, height: frame.height };
  }
  const value = ratioValue(ratio, orientation);
  const fitsByHeight = frame.width / frame.height > value;
  const width = fitsByHeight
    ? Math.round(frame.height * value)
    : frame.width;
  const height = fitsByHeight
    ? frame.height
    : Math.round(frame.width / value);
  return {
    x: Math.round((frame.width - width) / 2),
    y: Math.round((frame.height - height) / 2),
    width,
    height,
  };
}

/**
 * A rectangle made into a selection that can be: whole pixels, at least one,
 * no larger than the frame, in the ratio when there is one (the width leads),
 * and moved inside the frame rather than cut.
 * @param {{width: number, height: number}} frame
 * @param {{ratio: string, orientation: string}} selection
 * @param {{x: number, y: number, width: number, height: number}} rect
 */
function fit(frame, { ratio, orientation }, rect) {
  let width = clamp(Math.round(rect.width), 1, frame.width);
  let height = clamp(Math.round(rect.height), 1, frame.height);
  if (ratio !== 'free') {
    const value = ratioValue(ratio, orientation);
    height = Math.max(1, Math.round(width / value));
    if (height > frame.height) {
      height = frame.height;
      width = Math.max(1, Math.round(height * value));
    }
  }
  return {
    x: clamp(Math.round(rect.x), 0, frame.width - width),
    y: clamp(Math.round(rect.y), 0, frame.height - height),
    width,
    height,
  };
}

module.exports = { RATIOS, ratioValue, largestCentred, fit };
