'use strict';

// The rectangle of a crop (ADR 0033): which ratios there are, where a ratio
// starts, and what a rectangle becomes once it has to be inside the image and
// keep its ratio. Plain functions of a frame (the saved image as it is now, in
// px) and a selection, so that the session and its tests share one answer.

// Landscape, as width:height. Portrait is the same ratio turned, which is
// what the orientation switch is for: five choices instead of nine.
const RATIOS = ['free', '1:1', '4:3', '3:2', '16:9', '2:1', '3:1'];

// A ratio of the user's own, written width:height (5:2): two whole numbers, none
// of them nought, small enough to be a ratio and not a size
const CUSTOM_RATIO = /^([1-9]\d{0,2}):([1-9]\d{0,2})$/;

/**
 * The ratio a user typed, tidied (spaces, a slash or a x for the colon), or null
 * when it is none.
 * @param {string} typed
 * @returns {string|null}
 */
function parseRatio(typed) {
  const tidy = String(typed)
    .trim()
    .replace(/\s+/g, '')
    .replace(/[/x×]/gi, ':');
  return CUSTOM_RATIO.test(tidy) ? tidy : null;
}

/** Whether a ratio can be cropped to: 'free', one of the list, or a custom one */
const isRatio = (ratio) =>
  RATIOS.includes(ratio) || CUSTOM_RATIO.test(String(ratio));

const size = require('./size');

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
  // at least a pixel each way, whatever the ratio typed
  const width = fitsByHeight
    ? Math.max(1, Math.round(frame.height * value))
    : frame.width;
  const height = fitsByHeight
    ? frame.height
    : Math.max(1, Math.round(frame.width / value));
  return {
    x: Math.round((frame.width - width) / 2),
    y: Math.round((frame.height - height) / 2),
    width,
    height,
  };
}

/**
 * Where a selection of a size can be: it can go past the image, to take in what
 * is empty, but not so far that none of the image is left in it.
 * @param {{width: number, height: number}} frame
 * @param {{width: number, height: number}} selection its size
 * @returns {{x: [number, number], y: [number, number]}} the least and the most
 *   its corner can be
 */
function reach(frame, selection) {
  return {
    x: [-(selection.width - 1), frame.width - 1],
    y: [-(selection.height - 1), frame.height - 1],
  };
}

/**
 * The most a selection can measure: the ceiling of an image, or the image
 * itself when it is already larger (it was opened so, and all of it can be kept).
 * @param {{width: number, height: number}} frame
 * @returns {{width: number, height: number}}
 */
function ceiling(frame) {
  return {
    width: Math.max(size.MAX_SIZE, frame.width),
    height: Math.max(size.MAX_SIZE, frame.height),
  };
}

/**
 * A rectangle made into a selection that can be: whole pixels, at least one, no
 * larger than the ceiling of an image, in the ratio when there is one (the width
 * leads), and holding at least a pixel of the image. It can go past the frame.
 * @param {{width: number, height: number}} frame
 * @param {{ratio: string, orientation: string}} selection
 * @param {{x: number, y: number, width: number, height: number}} rect
 */
function fit(frame, { ratio, orientation }, rect) {
  const most = ceiling(frame);
  let width = clamp(Math.round(rect.width), 1, most.width);
  let height = clamp(Math.round(rect.height), 1, most.height);
  if (ratio !== 'free') {
    const value = ratioValue(ratio, orientation);
    height = Math.max(1, Math.round(width / value));
    if (height > most.height) {
      height = most.height;
      width = Math.max(1, Math.round(height * value));
    }
  }
  const room = reach(frame, { width, height });
  return {
    x: clamp(Math.round(rect.x), ...room.x),
    y: clamp(Math.round(rect.y), ...room.y),
    width,
    height,
  };
}

module.exports = {
  RATIOS,
  parseRatio,
  isRatio,
  ratioValue,
  largestCentred,
  reach,
  ceiling,
  fit,
};
