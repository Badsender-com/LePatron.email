'use strict';

/**
 * What stands at the end of a line, taken off by walking back from it: a
 * regular expression would start again at each character of a long run.
 */

const CLOSING_MARKER = /^\{\/[a-z0-9]+\}$/;

/** The text without the given characters at its end. */
function trimEndOf(text, characters) {
  let end = text.length;
  while (end > 0 && characters.includes(text[end - 1])) end -= 1;
  return text.slice(0, end);
}

// Where the closing markers that end a line start.
function closingMarkersAt(line) {
  let start = line.length;
  while (line[start - 1] === '}') {
    const open = line.lastIndexOf('{', start - 1);
    if (open < 0 || !CLOSING_MARKER.test(line.slice(open, start))) break;
    start = open;
  }
  return start;
}

/** A marked text without the spaces that end its lines, inside a mark or not. */
const withoutSpacesAtLineEnds = (marked) =>
  marked
    .split('\n')
    .map((line) => {
      const start = closingMarkersAt(line);
      return trimEndOf(line.slice(0, start), ' ') + line.slice(start);
    })
    .join('\n');

module.exports = { trimEndOf, withoutSpacesAtLineEnds };
