'use strict';

// A colour as every tool of the image editor takes it (ADR 0033): six
// lowercase hex digits with a hash, or nothing. The editor's picker gives hex
// and the browser's colour field gives hex, but a colour set by a company may
// be written any way, and each tool would otherwise have to know them all.

const tinycolor = require('tinycolor2');

/**
 * @param {*} value a colour, as a picker, a field or a company wrote it
 * @returns {string|null} `#rrggbb`, or null when it is no colour. The opacity
 *   is dropped: the tools take opaque colours.
 */
function normalizeColor(value) {
  if (typeof value !== 'string') return null;
  const text = value.trim();
  if (!text) return null;
  const color = tinycolor(text);
  return color.isValid() ? color.toHexString() : null;
}

module.exports = { normalizeColor };
