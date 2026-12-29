'use strict';

// Reads a component manifest (components/*.slots.js) the way both of its
// consumers need it: the compiler, which writes each slot's fallback into the
// compiled template, and the element modules, which hand the generator and the
// editor an element's defaults.
//
// The manifest is the one place an element's initial values are written. They
// used to be written twice — a string fallback in the manifest, a typed default
// in the element module — and the two had already drifted apart.

const {
  TEXT,
  RICH_TEXT,
  INLINE_TEXT,
  ATTR,
  URL,
} = require('./slot-contexts.js');

/**
 * What the generator substitutes when a value is refused at render time.
 *
 * The slot's default, unless the manifest gives a `fallback` of its own — which
 * it does where the default would be wrong in the markup: an empty `href` is a
 * link to the page itself, `#` is a link to nowhere.
 *
 * @param {{default: (string|number), fallback: (string|undefined)}} slot
 * @returns {string}
 */
function fallbackOf(slot) {
  if (slot.fallback !== undefined) return String(slot.fallback);
  return slot.default === undefined ? '' : String(slot.default);
}

/**
 * An element's initial values, typed as the generator and the editor expect:
 * a number for a PX slot, a string otherwise.
 *
 * @param {{slots: Object}} manifest
 * @returns {Object} slot name -> default
 */
function defaultsOf(manifest) {
  return Object.keys(manifest.slots).reduce((defaults, name) => {
    defaults[name] = manifest.slots[name].default;
    return defaults;
  }, {});
}

const WORDS = [TEXT, RICH_TEXT, INLINE_TEXT];

/**
 * The slots whose value is prose a reader sees, and that a translation may
 * therefore rewrite.
 *
 * Decided by the context, which already says what a value is: TEXT,
 * RICH_TEXT and INLINE_TEXT are words. An ATTR may be words (an image `alt`) or a keyword the
 * markup depends on (an `align`), so it counts only when the manifest declares
 * it `translatable`. URL, COLOR, PX and CSS_VALUE never do: a translated
 * colour or link is a broken one.
 *
 * @param {{slots: Object}} manifest
 * @returns {string[]} slot names
 */
function translatableOf(manifest) {
  return Object.keys(manifest.slots).filter((name) => {
    const { context, translatable } = manifest.slots[name];
    if (WORDS.includes(context)) return true;
    return context === ATTR && translatable === true;
  });
}

/**
 * The slot that makes an element something, or null: a text's words, an
 * image's source, a button's label. Blank, the element renders nothing in an
 * email (see isBlankElement in ../element-markup.js). Declared `required` in
 * the manifest; at most one per element.
 *
 * @param {{slots: Object}} manifest
 * @returns {string|null} a slot name
 */
function requiredOf(manifest) {
  const names = Object.keys(manifest.slots).filter(
    (name) => manifest.slots[name].required === true
  );
  if (names.length > 1) {
    throw new Error(
      `block-builder: a manifest declares ${names.length} required slots ` +
        `(${names.join(', ')}); an element is blank by one slot at most.`
    );
  }
  return names[0] || null;
}

// The tools of the canvas a slot may ask for (ADR 0041), each with the one
// context it writes.
const CANVAS_TOOLS = Object.freeze({
  'rich-text': RICH_TEXT,
  'inline-text': INLINE_TEXT,
  image: URL,
});

/**
 * The slot edited in the email itself, and the tool that edits it, or null:
 * the others are settings of the panel. Declared `canvas` in the manifest; at
 * most one per element, as its text or its picture is what one clicks.
 *
 * @param {{slots: Object}} manifest
 * @returns {{key: string, tool: string}|null}
 */
function canvasSlotOf(manifest) {
  const names = Object.keys(manifest.slots).filter(
    (name) => manifest.slots[name].canvas !== undefined
  );
  if (names.length === 0) return null;
  const [key] = names;
  const { canvas: tool, context } = manifest.slots[key];
  if (names.length > 1 || CANVAS_TOOLS[tool] !== context) {
    throw new Error(
      `block-builder: slot(s) ${names.join(', ')} cannot be edited in the ` +
        `canvas: one slot per element, and "${tool}" must match its context.`
    );
  }
  return { key, tool };
}

module.exports = {
  fallbackOf,
  defaultsOf,
  translatableOf,
  requiredOf,
  canvasSlotOf,
};
