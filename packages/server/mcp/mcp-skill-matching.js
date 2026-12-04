'use strict';

// How find_skills matches a query: by its meaningful words, whatever their
// case and accents, the skills that hold the most of them first. An
// assistant searches with a sentence ("rédiger un objet"): the little words
// of French match everything or nothing, so they count for nothing.

const COMBINING = new RegExp(
  `[${String.fromCharCode(0x300)}-${String.fromCharCode(0x36f)}]`,
  'g'
);

// The words of French that say nothing of a task.
const STOP_WORDS = new Set(
  (
    'a au aux avec ce ces cet cette d dans de des du en et je j l la le les ' +
    'leur leurs ma mes mon ne nos notre nous on ou par pas pour qu que qui sa ' +
    'se ses son sur ta tes ton un une vos votre vous y'
  ).split(' ')
);

const bare = (text) =>
  String(text).normalize('NFD').replace(COMBINING, '').toLowerCase();

/**
 * The meaningful words of a query: lower case, without accents, without the
 * little words of French, an elided article split off ("l'objet": "objet").
 *
 * @param {string} query
 * @returns {string[]}
 */
function wordsOf(query) {
  return bare(query)
    .split(/[\s'’]+/)
    .map((word) => word.replace(/^[^a-z0-9]+|[^a-z0-9]+$/g, ''))
    .filter((word) => word && !STOP_WORDS.has(word));
}

/**
 * The skills that match the query, those holding the most of its words
 * first, in the order they came for as many words. A skill holding none is
 * left out: none at all, and the caller lists them all.
 *
 * @param {Array<{ doc: Object }>} served
 * @param {string} [query]
 * @returns {Array<{ doc: Object }>}
 */
function matchingSkills(served, query) {
  const words = query ? wordsOf(query) : [];
  if (!words.length) return [];
  return served
    .map((entry, index) => {
      const { doc } = entry;
      const haystack = bare(
        `${doc.skillId} ${doc.title} ${doc.description || ''}`
      );
      const score = words.filter((word) => haystack.includes(word)).length;
      return { entry, index, score };
    })
    .filter(({ score }) => score > 0)
    .sort((a, b) => b.score - a.score || a.index - b.index)
    .map(({ entry }) => entry);
}

module.exports = { matchingSkills, wordsOf };
