'use strict';

// What the forms the person confirms in their client share (ADR 0035): in
// the language of their LePatron account, with no model to translate them.
// What the assistant wrote is shown as its own, on one line and bounded, so
// it never reads as the server's; the server's facts come after it.

// How long a text of the assistant is shown, at most.
const MAX_QUOTED_LENGTH = 300;

const KIND = {
  fr: { skill: 'la skill', expertise: "l'expertise" },
  en: { skill: 'the skill', expertise: 'the expertise' },
};

// In French a colon takes a no-break space before it.
const COLON = { fr: '\u00a0: ', en: ': ' };

const QUOTES = {
  fr: (text) => `«\u00a0${text}\u00a0»`,
  en: (text) => `"${text}"`,
};

const BY_ASSISTANT = {
  fr: "Écrit par l'assistant",
  en: 'Written by the assistant',
};

const NO = { fr: 'Non', en: 'No' };

/**
 * A text on one line, bounded.
 *
 * @param {string} text
 * @returns {string}
 */
function flat(text) {
  const line = String(text).replace(/\s+/g, ' ').trim();
  return line.length > MAX_QUOTED_LENGTH
    ? `${line.slice(0, MAX_QUOTED_LENGTH - 1)}…`
    : line;
}

/**
 * A quotation of a text, on one line, bounded.
 *
 * @param {'fr'|'en'} language
 * @param {string} text
 * @returns {string}
 */
const quoted = (language, text) => QUOTES[language](flat(text));

/**
 * A text the assistant wrote, under what it is: « Écrit par l'assistant ».
 *
 * @param {'fr'|'en'} language
 * @param {string} label what the text is
 * @param {string} text
 * @returns {string}
 */
const byAssistant = (language, label, text) =>
  `${label}\n${BY_ASSISTANT[language]}${COLON[language]}${quoted(
    language,
    text
  )}`;

/**
 * `label: value`, with the colon of the language.
 *
 * @param {'fr'|'en'} language
 * @param {string} label
 * @param {string} value
 * @returns {string}
 */
const said = (language, label, value) => `${label}${COLON[language]}${value}`;

/**
 * The form the person answers: its message, from its lines, and the choice.
 *
 * @param {'fr'|'en'} language
 * @param {string[]} lines
 * @param {{ question: string, yes: string }} choice
 * @returns {{ message: string, question: string, yes: string, no: string }}
 */
const formOf = (language, lines, { question, yes }) => ({
  message: lines.filter(Boolean).join('\n\n'),
  question,
  yes,
  no: NO[language],
});

module.exports = {
  KIND,
  MAX_QUOTED_LENGTH,
  flat,
  quoted,
  byAssistant,
  said,
  formOf,
};
