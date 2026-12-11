'use strict';

// The name of the saved copy is the one of the file the image comes from, which
// the user can change: only what is before the extension, the extension being
// the type of the file.

const EXTENSION = /\.[A-Za-z0-9]+$/;
const MAX_LENGTH = 100;

/**
 * `photo (2).jpg` is `photo (2)` and `.jpg`; a name with no extension has none.
 * @param {string} name
 * @returns {{base: string, extension: string}}
 */
function splitName(name) {
  const found = String(name).match(EXTENSION);
  return found
    ? { base: name.slice(0, -found[0].length), extension: found[0] }
    : { base: String(name), extension: '' };
}

/**
 * What the user typed, as a name a file can have: no slash or other character a
 * path is made of, no space at the ends, not too long. Empty when it is nothing.
 * @param {string} typed
 * @returns {string}
 */
function cleanBase(typed) {
  return String(typed)
    // eslint-disable-next-line no-control-regex
    .replace(/[\\/:*?"<>|\u0000-\u001f]/g, '')
    .replace(/\.+$/, '')
    .trim()
    .slice(0, MAX_LENGTH)
    .trim();
}

/**
 * The name of the saved copy: what was typed with the extension of the type
 * that is saved, or the name it had when what was typed is nothing.
 * @param {string} typed
 * @param {string} saved the name the copy would have had, with its extension
 * @returns {string}
 */
function savedName(typed, saved) {
  const base = cleanBase(typed);
  return base ? `${base}${splitName(saved).extension}` : saved;
}

module.exports = { splitName, cleanBase, savedName };
