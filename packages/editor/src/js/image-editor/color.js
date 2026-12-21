'use strict';

// A colour as every tool of the image editor takes it (ADR 0033): six
// lowercase hex digits with a hash (eight when it is not opaque), or nothing. The editor's picker gives hex
// and the browser's colour field gives hex, but a colour set by a company may
// be written any way, and each tool would otherwise have to know them all.

const tinycolor = require('tinycolor2');

/**
 * @param {*} value a colour, as a picker, a field or a company wrote it
 * @returns {string|null} `#rrggbb`, or `#rrggbbaa` when the colour is not
 *   opaque, or null when it is no colour
 */
function normalizeColor(value) {
  if (typeof value !== 'string') return null;
  const text = value.trim();
  if (!text) return null;
  const color = tinycolor(text);
  if (!color.isValid()) return null;
  return color.getAlpha() === 1 ? color.toHexString() : color.toHex8String();
}

/**
 * Whether a colour hides what is behind it.
 * @param {string} value a colour, in any form
 */
function isOpaque(value) {
  const color = normalizeColor(value);
  return color !== null && color.length === 7;
}

module.exports = { normalizeColor, isOpaque };
