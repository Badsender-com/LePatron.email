'use strict';

const { MERGE_TAG } = require('../text-correction/place-correction.js');
const { piecesOf, readMarked, plainOf } = require('./markers.js');
const { trimEndOf, withoutSpacesAtLineEnds } = require('./line-ends.js');
const {
  readRows,
  shownVariable,
  variableKey,
  isBold,
  isLink,
  isBlock,
} = require('./field-rows.js');
const { brokenRule, newFigures } = require('./version-rules.js');

/**
 * The text of a field as the model rewrites it, and back into its HTML (ADR
 * 0043). A link is a number: its address and its look never leave the editor.
 *
 * Shared by the editor, which marks the text and writes the version picked,
 * and by the server, which checks what the model returned.
 */

const open = (nodes) => nodes.map((node) => node.raw).join('');
const close = (nodes) =>
  [...nodes]
    .reverse()
    .map((node) => `</${node.name}>`)
    .join('');

// The text of the rows, each piece with the link and the bold around it, from
// the outermost: spaces collapsed as the rendering does.
function markedPieces({ rows, links }) {
  const numbered = new Set(links.map((link) => link.node));
  const pieces = [];
  rows
    .filter((row) => !row.blank)
    .forEach((row, i) => {
      if (i) pieces.push({ text: '\n' });
      let atStart = true;
      row.leaves.forEach((leaf) => {
        let text = leaf.text.replace(/[ \t\n\r\f]+/g, ' ');
        if (atStart) text = text.replace(/^ /, '');
        if (!text) return;
        atStart = text.endsWith(' ');
        const bold = leaf.chain.find(isBold);
        pieces.push({
          text,
          marks: leaf.chain.filter(
            (node) => node === bold || (isLink(node) && numbered.has(node))
          ),
        });
      });
    });
  // A line break is inside what goes on after it.
  return pieces.map((piece, i) => ({
    ...piece,
    marks: piece.marks || pieces[i + 1].marks,
    isBreak: !piece.marks,
  }));
}

/**
 * @param {string} html the value of a field
 * @returns {{ text: string, losesStyle: boolean, supported: boolean }}
 *   `losesStyle`: a style set on a few words would be lost; `supported`: false
 *   when the field holds what no text can stand for (an image, a table)
 */
function toMarkedText(html) {
  const read = readRows(html);
  const numberOf = new Map(read.links.map(({ node }, i) => [node, i + 1]));
  const nameOf = (node) =>
    isBold(node) ? 'bold' : `link${numberOf.get(node)}`;
  let text = '';
  let written = 0;
  let current = [];
  const moveTo = (marks) => {
    let shared = 0;
    while (shared < current.length && current[shared] === marks[shared]) {
      shared += 1;
    }
    [...current.slice(shared)].reverse().forEach((node) => {
      text += `{/${nameOf(node)}}`;
      written += 1;
    });
    marks.slice(shared).forEach((node) => {
      text += `{${nameOf(node)}}`;
      written += 1;
    });
    current = marks;
  };
  markedPieces(read).forEach((piece) => {
    if (piece.isBreak) {
      // Close what ends here; what starts on the next line opens after it.
      const shared = current.filter((node, i) => piece.marks[i] === node);
      moveTo(shared);
      text += '\n';
      return;
    }
    moveTo(piece.marks);
    text += piece.text.replace(/\u00a0/g, '{nbsp}');
  });
  moveTo([]);
  text = withoutSpacesAtLineEnds(text);
  // A text that already holds a marker, or a variable cut by a tag, would not
  // come back as it was.
  const variables = plainOf(text).match(MERGE_TAG) || [];
  const isRead =
    variables.every((tag) => text.includes(tag.replace(/\u00a0/g, '{nbsp}'))) &&
    piecesOf(text).filter((piece) => piece.mark).length === written &&
    read.rows.every((row) =>
      row.leaves.every((leaf) => plainOf(leaf.text) === leaf.text)
    );
  return {
    text,
    losesStyle: read.losesStyle,
    supported: read.supported && isRead,
  };
}

const encode = (text) =>
  text
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/\u00a0/g, '&nbsp;');

// A variable is written as the source had it: encoding its quotes or signs
// would change what the sending platform reads.
function writeText(text, rawVariables) {
  let html = '';
  let last = 0;
  for (const match of text.matchAll(MERGE_TAG)) {
    html += encode(text.slice(last, match.index));
    const raw =
      rawVariables.get(shownVariable(match[0])) ||
      rawVariables.get(variableKey(match[0]));
    html += raw === undefined ? encode(match[0]) : raw;
    last = match.index + match[0].length;
  }
  return html + encode(text.slice(last));
}

// The runs of a marked text, line by line; a line without words left out.
function linesOf(marked) {
  const lines = [[]];
  readMarked(marked).runs.forEach((run) => {
    run.text.split('\n').forEach((text, i) => {
      if (i) lines.push([]);
      if (text) lines[lines.length - 1].push({ ...run, text });
    });
  });
  return lines
    .filter((line) => line.some((run) => /[^\s\u00a0]/.test(run.text)))
    .map((line) =>
      line.map((run, i) => {
        let { text } = run;
        if (i === 0) text = text.replace(/^ +/, '');
        if (i === line.length - 1) text = trimEndOf(text, ' ');
        return { ...run, text };
      })
    );
}

function writeLine(line, { links, bold, rawVariables }) {
  let html = '';
  let current = null;
  const linkOf = (run) => links[run.link - 1] || null;
  const leave = () => {
    if (current) html += close([current.node, ...current.look]);
    current = null;
  };
  line.forEach((run) => {
    const link = linkOf(run);
    if (link !== current) {
      leave();
      if (link) html += open([link.node, ...link.look]);
      current = link;
    }
    const text = writeText(run.text, rawVariables);
    html += run.bold && bold ? `${open([bold])}${text}${close([bold])}` : text;
  });
  leave();
  return html;
}

// Which row each line goes to: the rows in order, the last one again for the
// lines past them; the blank rows kept between the lines they separate.
function placeLines(rows, lines) {
  const placed = [];
  let blanks = [];
  let next = 0;
  let last = null;
  rows.forEach((row) => {
    if (row.blank) {
      blanks.push({ row });
    } else if (next < lines.length) {
      placed.push(...blanks, { row, line: lines[next] });
      blanks = [];
      next += 1;
      last = row;
    } else {
      blanks = [];
    }
  });
  lines
    .slice(next)
    .forEach((line) => placed.push({ row: last, line, isAdded: true }));
  return placed.concat(blanks);
}

/**
 * A version written into the HTML of its field: each line in the place of the
 * original's, each link with its own address and look.
 *
 * @param {string} marked a version that breaks no rule (`brokenRule`)
 * @param {string} html the field's value the version was written from
 * @returns {string}
 */
function toHtml(marked, html) {
  const read = readRows(html);
  const lines = linesOf(marked);
  if (!lines.length || !read.rows.some((row) => !row.blank)) return html;

  const placed = placeLines(read.rows, lines);
  let out = '';
  let path = [];
  placed.forEach(({ row, line, isAdded }, i) => {
    const previous = i ? placed[i - 1].row : null;
    let shared = 0;
    while (shared < path.length && path[shared] === row.path[shared]) {
      shared += 1;
    }
    const block = path.map(isBlock).lastIndexOf(true);
    // An added line is a new paragraph, or a line break where there is none.
    if (isAdded && block !== -1) shared = Math.min(shared, block);
    const sameBlock = shared > block;
    let br = previous && !isAdded ? previous.br || '' : '';
    if (isAdded && block === -1) br = '<br>';
    out += sameBlock
      ? close(path.slice(shared)) + br
      : br + close(path.slice(shared));
    out += open(row.path.slice(shared));
    out += line
      ? writeLine(line, read)
      : row.leaves.map((leaf) => leaf.raw).join('');
    path = row.path;
  });
  const { row: end, isAdded } = placed[placed.length - 1];
  const isWhole = !isAdded && end === read.rows[read.rows.length - 1];
  return out + ((isWhole && end.br) || '') + close(path);
}

module.exports = { toMarkedText, toHtml, plainOf, brokenRule, newFigures };
