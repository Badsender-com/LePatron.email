'use strict';

// The size a resize asks for, and what it can be (ADR 0033): one function of
// the size the image has, what was typed and whether the ratio is locked, so
// that the session and its tests share one answer.

// The longest side an image can be given, in px: past it a file is too heavy
// for an email
const MAX_SIZE = 4000;

/**
 * With the ratio locked one side is enough and gives the other, the width
 * leading if both are given; unlocked, each side is its own. No side goes past
 * the ceiling (the ratio kept when locked), none under one pixel, and sides
 * are whole pixels.
 * @param {{width: number, height: number}} current the size the image has
 * @param {{width?: number, height?: number}} asked
 * @param {boolean} ratioLocked
 * @returns {{width: number, height: number, capped: boolean}} capped says the
 *   size asked for went past the ceiling
 */
function resolve(current, asked, ratioLocked) {
  let width = current.width;
  let height = current.height;
  let capped = false;
  if (ratioLocked) {
    const ratio = current.height / current.width;
    if (asked.width !== undefined) {
      width = asked.width;
      height = asked.width * ratio;
    } else {
      height = asked.height;
      width = asked.height / ratio;
    }
    const longest = Math.max(width, height);
    if (longest > MAX_SIZE) {
      width = (width * MAX_SIZE) / longest;
      height = (height * MAX_SIZE) / longest;
      capped = true;
    }
  } else {
    if (asked.width !== undefined) width = asked.width;
    if (asked.height !== undefined) height = asked.height;
    capped = width > MAX_SIZE || height > MAX_SIZE;
  }
  const whole = (side) => Math.min(MAX_SIZE, Math.max(1, Math.round(side)));
  return { width: whole(width), height: whole(height), capped };
}

module.exports = { MAX_SIZE, resolve };
