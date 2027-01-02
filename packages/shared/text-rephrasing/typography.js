'use strict';

const { MERGE_TAG } = require('../text-correction/place-correction.js');

/**
 * The typography a model forgets (ADR 0043), set in code: the non-breaking
 * spaces and the form of the apostrophes. It only replaces a character that is
 * there, never adds one: « 50% » or « Prêt? » are right in other languages.
 */

// What no typography touches: the variables and the addresses.
const KEPT = new RegExp(
  String.raw`${MERGE_TAG.source}|(?:https?:\/\/|www\.)\S+`,
  'gi'
);
const APOSTROPHE = /(?<=\p{L})['’](?=[\p{L}\p{N}«]|\{(?!\/|nbsp))/gu;

const RULES = [
  // Before a high punctuation mark, a closing marker between them or not.
  [/ (?=(?:\{\/?[a-z]+\d*\})*[:;!?»])/g, '{nbsp}'],
  [/« /g, '«{nbsp}'],
  [/(?<=\d) (?=€|%(?![%\w]))/g, '{nbsp}'],
  [
    /(?<![\d.,])\d{1,3}(?: \d{3})+(?!\d)/g,
    (figure) => figure.replaceAll(' ', '{nbsp}'),
  ],
];

// Each match of the pattern outside what is kept, read with what is around it.
function replaceOutside(text, pattern, replacement) {
  const kept = [...text.matchAll(KEPT)].map((match) => [
    match.index,
    match.index + match[0].length,
  ]);
  return text.replace(pattern, (match, ...rest) => {
    const at = rest.find((value) => typeof value === 'number');
    const end = at + match.length;
    if (kept.some(([from, to]) => at < to && end > from)) return match;
    return typeof replacement === 'function' ? replacement(match) : replacement;
  });
}

/**
 * The form of apostrophe the first text that has one uses.
 * @param {string[]} texts
 * @returns {"'"|'’'|null} null when none has any, or when it mixes both
 */
function apostropheOf(texts) {
  const forms = texts
    .map((text) => [
      ...new Set(text.replace(KEPT, ' ').match(APOSTROPHE) || []),
    ])
    .find((found) => found.length);
  return forms?.length === 1 ? forms[0] : null;
}

/**
 * @param {string} marked a marked text
 * @param {string|null} [apostrophe] the form to write, none changed without it
 * @returns {string}
 */
function typeset(marked, apostrophe = null) {
  const spaced = RULES.reduce(
    (text, [pattern, replacement]) =>
      replaceOutside(text, pattern, replacement),
    marked
  );
  return apostrophe ? replaceOutside(spaced, APOSTROPHE, apostrophe) : spaced;
}

module.exports = { typeset, apostropheOf };
