'use strict';

// How find_skills matches a query: by its meaningful words, whatever their
// case and accents, the skills that hold the most of them first. An
// assistant searches with a sentence ("rédiger un objet"): the little words
// of French match everything or nothing, so they count for nothing. A word
// matches the start of a word of the skill ("objet" finds "objets"), never
// its middle ("il" is not found in "email").

const { bare: withoutAccents } = require('../utils/text-search.js');

// The words of French that say nothing of a task, the elided ones (c', n',
// s'…) included. Listed rather than every short word left out: two letters
// may name a task here, as qc or ia do.
const STOP_WORDS = new Set(
  (
    'a ai as au aux avec c ca car ce ces cet cette d dans de des donc du ' +
    'elle elles en es est et etc il ils j je l la le les leur leurs m ma ' +
    'mais me mes moi mon n ne ni nos notre nous on ont ou par pas peu plus ' +
    'pour qu que quel quelle quoi qui s sa se ses si son sont sur t ta te ' +
    'tes toi ton tout tous tu un une vos votre vous y'
  ).split(' ')
);

const bare = (text) => withoutAccents(text).toLowerCase();
const WORD_SEPARATOR = /[^a-z0-9]+/;

/**
 * The meaningful words of a query: lower case, without accents, without the
 * little words of French, an elided article split off ("l'objet": "objet").
 *
 * @param {string} query
 * @returns {string[]}
 */
function wordsOf(query) {
  return bare(query)
    .split(WORD_SEPARATOR)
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
      ).split(WORD_SEPARATOR);
      const score = words.filter((word) =>
        haystack.some((candidate) => candidate.startsWith(word))
      ).length;
      return { entry, index, score };
    })
    .filter(({ score }) => score > 0)
    .sort((a, b) => b.score - a.score || a.index - b.index)
    .map(({ entry }) => entry);
}

module.exports = { matchingSkills, wordsOf };
