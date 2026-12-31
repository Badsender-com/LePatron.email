'use strict';

const {
  tokenize,
  BLOCK_TAG,
  MERGE_TAG,
} = require('../text-correction/place-correction.js');

/**
 * The HTML of a text field read as rows, the lines a reader sees (ADR 0043):
 * what its text is, and what each line is wrapped in, so that a new text can
 * be written in the same places. No DOM: the server's tests and the editor
 * read it alike.
 */

const isBold = (node) => node.name === 'strong' || node.name === 'b';
const isLink = (node) => node.name === 'a';
const isBlock = (node) => BLOCK_TAG.test(node.name);
// A wrapper that changes nothing the reader sees.
const isBare = (node) => /^<(span|font)\s*>$/i.test(node.raw);

// Inside a text, what a rewritten text could not keep: the field is left out.
const NOT_TEXT = /^(img|hr|table|tbody|thead|tr|td|th|input|button|select|textarea|svg|video|audio|iframe|object|style|script)$/;

const SPACES = /[ \t\n\r\f]+/g;
const isVisible = (leaf) => /[^\s\u00a0]/.test(leaf.text);

/** The part of the chains, from the outermost element, that all of them share. */
function commonPrefix(chains) {
  const [first, ...others] = chains;
  let length = first.length;
  others.forEach((chain) => {
    let i = 0;
    while (i < length && chain[i] === first[i]) i += 1;
    length = i;
  });
  return first.slice(0, length);
}

// What wraps a whole row: the elements all its text is in, down to a link,
// whose own look goes with it. The bold is a marker, never a wrapper.
function pathOf(leaves) {
  const shared = commonPrefix(leaves.map((leaf) => leaf.chain));
  const link = shared.findIndex(isLink);
  return (link === -1 ? shared : shared.slice(0, link)).filter(
    (node) => !isBold(node)
  );
}

function readTokens(html) {
  const rows = [];
  let supported = true;
  let stack = [];
  let leaves = [];
  const flush = (br = null) => {
    if (leaves.length || br) rows.push({ leaves, br, chain: [...stack] });
    leaves = [];
  };
  const addText = (units) =>
    leaves.push({
      units,
      text: units.map((unit) => unit.text).join(''),
      raw: units.map((unit) => unit.raw).join(''),
      chain: [...stack],
    });

  tokenize(html).forEach((token) => {
    if (token.type === 'text') {
      const text = token.units.map((unit) => unit.text).join('');
      // The indentation of the source between two paragraphs is no text.
      if (leaves.length || text.replace(SPACES, '')) addText(token.units);
      return;
    }
    const { raw, name } = token;
    if (raw.startsWith('<%')) {
      addText([{ raw, text: raw }]);
    } else if (!name || NOT_TEXT.test(name)) {
      supported = false;
    } else if (name === 'br') {
      flush(raw);
    } else if (raw.startsWith('</')) {
      const index = stack.map((node) => node.name).lastIndexOf(name);
      if (BLOCK_TAG.test(name)) flush();
      if (index !== -1) stack = stack.slice(0, index);
    } else {
      if (BLOCK_TAG.test(name)) flush();
      stack.push({ name, raw });
    }
  });
  flush();
  return { rows, supported };
}

// Each link that holds text, in reading order, with the look of its words.
function linksOf(leaves) {
  const inside = new Map();
  leaves.forEach((leaf) => {
    const link = leaf.chain.find(isLink);
    if (!link) return;
    if (!inside.has(link)) inside.set(link, []);
    inside.get(link).push(leaf.chain.slice(leaf.chain.indexOf(link) + 1));
  });
  return Array.from(inside, ([node, chains]) => ({
    node,
    look: commonPrefix(chains).filter(
      (inner) => !isBold(inner) && !isBlock(inner)
    ),
  }));
}

// A variable as it shows: its spaces are collapsed with those of the text.
const shownVariable = (tag) => tag.replace(SPACES, ' ');
// What tells a variable from another: its spaces count only between two words.
const variableKey = (tag) =>
  tag.replace(/\s+/g, ' ').replace(/ ?([^\w\s]) ?/g, '$1');

// The variables as the source writes them (`&lt;%= x %&gt;`), by what they show,
// and by their key for a version that spaces them otherwise.
function rawVariablesOf(leaves) {
  const raws = new Map();
  leaves.forEach(({ units, text }) => {
    for (const match of text.matchAll(MERGE_TAG)) {
      const end = match.index + match[0].length;
      let offset = 0;
      let raw = '';
      units.forEach((unit) => {
        if (offset >= match.index && offset < end) raw += unit.raw;
        offset += unit.text.length;
      });
      raws.set(shownVariable(match[0]), raw);
      const key = variableKey(match[0]);
      if (!raws.has(key)) raws.set(key, raw);
    }
  });
  return raws;
}

/**
 * @param {string} html
 * @returns {{
 *   rows: Array<{ leaves: Array, br: string|null, blank: boolean, path: Array }>,
 *   links: Array<{ node: Object, look: Array }>,
 *   bold: Object|null,
 *   rawVariables: Map<string, string>,
 *   losesStyle: boolean,
 *   supported: boolean,
 * }}
 */
function readRows(html) {
  const read = readTokens(String(html == null ? '' : html));
  const rows = read.rows.map((row) => {
    const visible = row.leaves.filter(isVisible);
    const blank = !visible.length;
    return {
      leaves: row.leaves,
      br: row.br,
      blank,
      path: blank
        ? row.chain.filter((node) => !isLink(node) && !isBold(node))
        : pathOf(visible),
    };
  });
  const visible = rows.flatMap((row) => row.leaves.filter(isVisible));
  const links = linksOf(visible);
  const kept = new Set(
    rows.flatMap((row) => row.path).concat(links.flatMap((link) => link.look))
  );
  const bolds = visible.flatMap((leaf) => leaf.chain.find(isBold) || []);
  return {
    rows,
    links,
    bold: bolds[0] || null,
    rawVariables: rawVariablesOf(visible),
    losesStyle:
      // The bold words all take the look of the first ones.
      bolds.some((node) => node.raw !== bolds[0].raw) ||
      visible.some((leaf) =>
        leaf.chain.some(
          (node) =>
            !kept.has(node) && !isLink(node) && !isBold(node) && !isBare(node)
        )
      ),
    supported: read.supported,
  };
}

module.exports = {
  readRows,
  shownVariable,
  variableKey,
  isBold,
  isLink,
  isBlock,
};
