'use strict';

const {
  MERGE_TAG,
  DELIMITER,
} = require('../text-correction/place-correction.js');
const { piecesOf, readMarked, plainOf } = require('./markers.js');
const { trimEndOf } = require('./line-ends.js');
const { variableKey } = require('./field-rows.js');

/**
 * What a rewritten text must keep of the original, checked in code (ADR 0043):
 * the model is told the rules, it is never trusted with them.
 */

const ADDRESS = /(?:https?:\/\/|www\.)\S+/gi;
// What may follow an address in a sentence, and is no part of it.
const AFTER_ADDRESS = '.,;:!?…)]»”’"\'';
const NUMBER = /\d{1,3}(?:[ \u00a0\u202f]\d{3})+(?:[.,]\d+)?|\d+(?:[.,]\d+)*/g;

// Two lists of the same elements, in any order, read the same.
const byValue = (a, b) => Number(a > b) - Number(a < b);
const sorted = (list) => [...list].sort(byValue).join('\n');

// The addresses a text shows, each once, whole.
const addressesOf = (marked) => [
  ...new Set(
    // A variable inside an address may be spaced otherwise.
    (
      plainOf(marked)
        .replace(MERGE_TAG, (tag) => variableKey(tag))
        .match(ADDRESS) || []
    ).map((address) => trimEndOf(address, AFTER_ADDRESS))
  ),
];

const linksOpened = (marked) =>
  piecesOf(marked)
    .filter((piece) => piece.mark === 'link' && !piece.closing)
    .map((piece) => piece.number);

function linkBroken(original, version) {
  const { runs, linkBroken: malformed } = readMarked(version);
  if (malformed) return true;
  if (sorted(linksOpened(original)) !== sorted(linksOpened(version))) {
    return true;
  }
  const hasWords = (number) =>
    runs.some(({ link, text }) => link === number && /[^\s\u00a0]/.test(text));
  if (!linksOpened(version).every(hasWords)) return true;
  // An address in the text is kept whole: none new, none cut, none lost.
  return sorted(addressesOf(original)) !== sorted(addressesOf(version));
}

// What opens, turns or closes a part of the text: its place counts too.
const CONTROL = /^(?:\{%|<%(?!=)|%%\[|\{\{\s*(?:[#/^]|else\b))/i;
// A single word in braces: a marker the text does not have, or an invention.
const BRACED = /(?<![{$])\{\/?[a-z]+\d*\}(?!\})/gi;

const variablesIn = (text) => (text.match(MERGE_TAG) || []).map(variableKey);
const variablesOf = (marked) => variablesIn(plainOf(marked));
// Those written whole: neither a marker nor a line break inside.
const wholeVariablesOf = (marked) =>
  readMarked(marked).runs.flatMap(({ text }) =>
    text.split('\n').flatMap(variablesIn)
  );

function variableBroken(original, version) {
  const variables = (marked) => sorted(variablesOf(marked));
  const controls = (marked) =>
    variablesOf(marked)
      .filter((tag) => CONTROL.test(tag))
      .join('\n');
  // Half a variable is one still, for the sending platform.
  const delimiters = (marked) => sorted(plainOf(marked).match(DELIMITER) || []);
  return (
    variables(original) !== variables(version) ||
    variables(version) !== sorted(wholeVariablesOf(version)) ||
    controls(original) !== controls(version) ||
    (plainOf(version).match(BRACED) || []).some(
      (word) => !plainOf(original).includes(word)
    ) ||
    delimiters(original) !== delimiters(version)
  );
}

function boldBroken(original, version) {
  const read = readMarked(version);
  return (
    read.boldBroken ||
    (read.runs.some((run) => run.bold) &&
      !readMarked(original).runs.some((run) => run.bold))
  );
}

/**
 * The first rule a version breaks, or null.
 * @param {string} original the marked text sent
 * @param {string} version the marked text that came back
 * @returns {'empty'|'link'|'variable'|'bold'|null}
 */
function brokenRule(original, version) {
  if (!plainOf(version).trim()) return 'empty';
  if (linkBroken(original, version)) return 'link';
  if (variableBroken(original, version)) return 'variable';
  if (boldBroken(original, version)) return 'bold';
  return null;
}

// Every figure of a text, « 1 200 » and « 1200 » the same, variables aside.
const figuresOf = (marked) =>
  (plainOf(marked).replace(MERGE_TAG, ' ').match(NUMBER) || []).map((figure) =>
    figure.replace(/[ \u00a0\u202f]/g, '').replace(/,/g, '.')
  );

/**
 * The figures of a version found nowhere in what it was written from.
 * @param {string} version
 * @param {string[]} sources
 * @returns {string[]} each once
 */
function newFigures(version, sources) {
  const known = new Set(sources.flatMap(figuresOf));
  return [...new Set(figuresOf(version))].filter(
    (figure) => !known.has(figure)
  );
}

module.exports = { brokenRule, newFigures };
