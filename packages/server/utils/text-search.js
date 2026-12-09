'use strict';

// Finding a piece of text in a name, whatever its case and its accents:
// "evenement" finds "Événement", and "Événement" finds "evenement". Written as
// a regular expression, so the database applies it as JavaScript does.

// The combining accents Unicode splits a letter from (NFD).
const COMBINING = new RegExp(
  `[${String.fromCharCode(0x300)}-${String.fromCharCode(0x36f)}]`,
  'g'
);
// The letters French and the other Latin languages accent.
const FOLDS = {
  a: 'aàáâãäå',
  c: 'cç',
  e: 'eèéêë',
  i: 'iìíîï',
  n: 'nñ',
  o: 'oòóôõö',
  u: 'uùúûü',
  y: 'yýÿ',
};

// The ligatures French writes, and the letters they stand for: "coeur"
// finds "cœur", and "cœur" finds "coeur".
const LIGATURES = { œ: 'oe', Œ: 'OE', æ: 'ae', Æ: 'AE' };

/**
 * A text without its accents and its ligatures, its case kept.
 *
 * @param {string} text
 * @returns {string}
 */
const bare = (text) =>
  String(text)
    .normalize('NFD')
    .replace(COMBINING, '')
    .replace(/[œŒæÆ]/g, (ligature) => LIGATURES[ligature]);

// Every way a letter may be written, as a character class.
const foldOf = (letter) => {
  const variants = FOLDS[letter.toLowerCase()];
  return variants ? `[${variants}${variants.toUpperCase()}]` : letter;
};

/**
 * The pattern matching a text anywhere, every accent of its letters allowed.
 * Its metacharacters are escaped: the text is never a pattern itself.
 *
 * @param {string} text
 * @returns {string} a regular expression's source, for the `i` flag
 */
function containingPattern(text) {
  return bare(text)
    .replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
    .replace(/oe|ae|[aceinouy]/gi, (letters) => {
      if (letters.length === 1) return foldOf(letters);
      const ligature = letters.toLowerCase() === 'oe' ? 'œŒ' : 'æÆ';
      return `(?:${foldOf(letters[0])}${foldOf(letters[1])}|[${ligature}])`;
    });
}

/**
 * A MongoDB condition: the field holds the text, whatever its case and accents.
 *
 * @param {string} text
 * @returns {{ $regex: string, $options: string }}
 */
function containing(text) {
  return { $regex: containingPattern(text), $options: 'i' };
}

/**
 * @param {string} text
 * @returns {RegExp} testing a string the way `containing` does in MongoDB
 */
function containingRegExp(text) {
  return new RegExp(containingPattern(text), 'i');
}

module.exports = { bare, containing, containingRegExp };
