'use strict';

/**
 * The markers a text carries to the model and back (ADR 0043): `{link1}` to
 * `{/link1}` around the words of a link, `{bold}` to `{/bold}`, and `{nbsp}`.
 */

const MARKER = /\{(\/?)(?:link(\d+)|(bold))\}|\{nbsp\}/g;

// `{{bold}}` and `${link1}` are personalization variables, not markers. After
// a dollar, a space or a marker that has its pair is none: « 50 $ de rabais ».
function isVariable(marked, { index, 0: marker }) {
  const before = marked[index - 1];
  if (before === '{') return marked[index + marker.length] === '}';
  const isMarker =
    marker === '{nbsp}' ||
    marker.startsWith('{/') ||
    marked.includes(`{/${marker.slice(1)}`);
  return before === '$' && !isMarker;
}

/**
 * A marked text cut at its markers.
 * @param {string} marked
 * @returns {Array<{ text: string } | { mark: 'link'|'bold', closing: boolean, number?: number }>}
 */
function piecesOf(marked) {
  const pieces = [];
  let last = 0;
  const push = (text) => text && pieces.push({ text });
  for (const match of marked.matchAll(MARKER)) {
    if (isVariable(marked, match)) continue;
    push(marked.slice(last, match.index));
    last = match.index + match[0].length;
    if (match[0] === '{nbsp}') push('\u00a0');
    else {
      pieces.push({
        mark: match[3] ? 'bold' : 'link',
        closing: match[1] === '/',
        ...(match[2] && { number: Number(match[2]) }),
      });
    }
  }
  push(marked.slice(last));
  return pieces;
}

/**
 * The runs of a marked text, each with the link and the bold it is in, and
 * whether its markers are well formed: opened then closed, never twice at once.
 *
 * @param {string} marked
 * @returns {{ runs: Array<{ text: string, link: number|null, bold: boolean }>,
 *   linkBroken: boolean, boldBroken: boolean }}
 */
function readMarked(marked) {
  const runs = [];
  let link = null;
  let bold = false;
  let linkBroken = false;
  let boldBroken = false;
  piecesOf(marked).forEach((piece) => {
    if (piece.text !== undefined) {
      const last = runs[runs.length - 1];
      if (last && last.link === link && last.bold === bold) {
        last.text += piece.text;
      } else {
        runs.push({ text: piece.text, link, bold });
      }
    } else if (piece.mark === 'bold') {
      if (bold !== piece.closing) boldBroken = true;
      bold = !piece.closing;
    } else {
      if (link !== (piece.closing ? piece.number : null)) linkBroken = true;
      link = piece.closing ? null : piece.number;
    }
  });
  return {
    runs,
    linkBroken: linkBroken || link !== null,
    boldBroken: boldBroken || bold,
  };
}

/** The text without its markers, a non-breaking space as the character. */
const plainOf = (marked) =>
  piecesOf(marked)
    .map((piece) => piece.text || '')
    .join('');

module.exports = { piecesOf, readMarked, plainOf };
