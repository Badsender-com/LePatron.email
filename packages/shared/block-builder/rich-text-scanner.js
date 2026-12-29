'use strict';

// Finds the tags of a rich text (rich-text.js), in one pass whatever the input
// is: what a tag may be is decided there, this only says where one is.

const GREATER_THAN = 62; // >
const DOUBLE_QUOTE = 34; // "
const SINGLE_QUOTE = 39; // '

// A tag name: a letter, then letters and digits.
const isNameStart = (code) =>
  (code >= 65 && code <= 90) || (code >= 97 && code <= 122);
const isNameChar = (code) => isNameStart(code) || (code >= 48 && code <= 57);

/**
 * Where the tag whose attributes start at each position would end.
 *
 * `ends[q]` is the index of the `>` closing a tag whose attribute section
 * starts at `q` — quoted values skipped whole, so a `>` inside one does not
 * count — or -1 when no `>` ever closes it. Computed once, right to left, so
 * finding the end of any tag is a lookup rather than a scan to the end of the
 * input from every `<`.
 *
 * @param {string} html
 * @returns {Int32Array}
 */
function tagEnds(html) {
  const ends = new Int32Array(html.length + 1);
  ends[html.length] = -1;
  // The next quote of each kind at or after the position being computed.
  let nextDouble = -1;
  let nextSingle = -1;

  for (let q = html.length - 1; q >= 0; q -= 1) {
    const code = html.charCodeAt(q);
    if (code === GREATER_THAN) {
      ends[q] = q;
    } else if (code === DOUBLE_QUOTE) {
      ends[q] = nextDouble === -1 ? -1 : ends[nextDouble + 1];
      nextDouble = q;
    } else if (code === SINGLE_QUOTE) {
      ends[q] = nextSingle === -1 ? -1 : ends[nextSingle + 1];
      nextSingle = q;
    } else {
      ends[q] = ends[q + 1];
    }
  }

  return ends;
}

/**
 * The tag opening at `start`, or null when what is there is not one.
 *
 * Reads `<`, an optional `/`, a name made of a letter then letters and digits,
 * an attribute section and its closing `>`.
 *
 * @param {string} html
 * @param {number} start the index of a `<`
 * @param {Int32Array} ends see tagEnds
 * @returns {{ end: number, tag: string, isClose: boolean, attributes: string }|null}
 */
function readTag(html, start, ends) {
  const isClose = html.charCodeAt(start + 1) === 47; // /
  const nameStart = start + (isClose ? 2 : 1);
  if (!isNameStart(html.charCodeAt(nameStart))) return null;

  let nameEnd = nameStart + 1;
  while (nameEnd < html.length && isNameChar(html.charCodeAt(nameEnd))) {
    nameEnd += 1;
  }

  const close = ends[nameEnd];
  if (close === -1) return null;

  return {
    end: close + 1,
    tag: html.slice(nameStart, nameEnd).toLowerCase(),
    isClose,
    attributes: html.slice(nameEnd, close),
  };
}

module.exports = { tagEnds, readTag };
