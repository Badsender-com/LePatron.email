'use strict';

// The inline styles a composed text may keep: what the editor's text toolbar
// writes on a word, and nothing else.
//
// Built like the tags (rich-text.js): a declaration is not cleaned, it is
// recognised — a known property with a value of a known form — and written
// again, or dropped. No form lets through a quote, a bracket other than
// `rgb()`'s, a backslash or a reference, so a kept value ends neither the
// declaration nor the attribute, and names no URL.

// Beyond it no value here is one: nothing longer is even tried.
const MAX_VALUE_LENGTH = 40;

const HEX = '#(?:[0-9a-f]{3}|[0-9a-f]{6})';
const CHANNEL = '\\s{0,2}\\d{1,3}\\s{0,2}';
const COLOR = new RegExp(
  `^(?:${HEX}|rgb\\(${CHANNEL},${CHANNEL},${CHANNEL}\\)|[a-z]{3,20})$`,
  'i'
);
const FONT_SIZE = /^\d{1,3}(?:\.\d{1,2})?px$/i;
const LETTER_SPACING = /^-?(?:\d{1,2}(?:\.\d{1,3})?|\.\d{1,3})(?:px|em)$/i;
const DECORATION = /^(?:none|underline|line-through|underline line-through|line-through underline)$/i;

const SPAN_STYLES = {
  color: COLOR,
  'background-color': COLOR,
  'font-size': FONT_SIZE,
  'letter-spacing': LETTER_SPACING,
  'text-decoration': DECORATION,
};

// A few words of a button. No size: its lines are held to one height, which
// Outlook applies to the letter, and would cut a larger word.
const INLINE_STYLES = {
  color: COLOR,
  'background-color': COLOR,
  'letter-spacing': LETTER_SPACING,
  'text-decoration': DECORATION,
};

// A link's dialog sets its colour and whether it is underlined.
const LINK_STYLES = {
  color: COLOR,
  'text-decoration': DECORATION,
};

// The element's line height is a size in px, made for its own words: a larger
// one set on a few of them would run into the line above. With the element's
// own proportion (21 for 14), a line grows with what it holds.
const LINE_HEIGHT_OF_SIZED = 'line-height:1.5';

/**
 * @param {string} raw a `style` attribute, as written
 * @param {Object<string, RegExp>} rules what may be kept, by property
 * @returns {string} the declarations to write, safe in an attribute, or ''
 */
function keepStyles(raw, rules) {
  const kept = new Map();
  raw.split(';').forEach((declaration) => {
    const colon = declaration.indexOf(':');
    if (colon === -1) return;
    const property = declaration.slice(0, colon).trim().toLowerCase();
    const value = declaration.slice(colon + 1).trim();
    if (!Object.prototype.hasOwnProperty.call(rules, property)) return;
    if (value.length > MAX_VALUE_LENGTH || !rules[property].test(value)) return;
    // The last one wins, as in a browser.
    kept.set(property, value.toLowerCase());
  });
  const written = Array.from(
    kept,
    ([property, value]) => `${property}:${value}`
  );
  if (kept.has('font-size')) written.push(LINE_HEIGHT_OF_SIZED);
  return written.join(';');
}

module.exports = { keepStyles, SPAN_STYLES, INLINE_STYLES, LINK_STYLES };
