'use strict';

// The form of a publication, once its check is done (ADR 0035): the release
// note and the pitch, then the server's facts: the version, the test cases
// replayed, how many fail and how many differ, and what the publication
// warns of.

const {
  KIND,
  byAssistant,
  quoted,
  said,
  formOf,
} = require('./mcp-form-words.js');
const {
  ConsumedWarningCodes,
} = require('../ai-skill/services/consumed-expertises.js');

// A warning: the expertises it names, then what it means.
const sentences = (language, label, ids, meaning) =>
  [said(language, label, `${ids}.`), meaning].join(' ');

const PUBLICATION = {
  fr: {
    intro: "L'assistant propose de publier une nouvelle version.",
    note: 'Note de version',
    pitch: 'Présentation',
    what: ({ kind, id, version }) =>
      said(
        'fr',
        `Publier la version ${version} de ${KIND.fr[kind]} ${id}`,
        'les fonctionnalités de LePatron la liront aussitôt.'
      ),
    cases: ({ cases, failed, differs = 0 }) =>
      said(
        'fr',
        'Cas de test',
        `${cases} rejoués, ${failed} en échec, ${differs} diffèrent.`
      ),
    notReplayed: (count) => said('fr', 'Cas de test non rejoués', `${count}.`),
    missing: (ids) =>
      said('fr', 'Skills de fonctionnalité sans cas de test', `${ids}.`),
    warnings: {
      [ConsumedWarningCodes.NOT_PUBLISHED]: (ids) =>
        sentences(
          'fr',
          'Ces expertises consommées ne sont pas publiées',
          ids,
          "L'assistant ne les reçoit pas tant qu'elles ne le sont pas."
        ),
      [ConsumedWarningCodes.PLATFORM_ONLY]: (ids) =>
        sentences(
          'fr',
          "Ces expertises consommées sont réservées à l'entreprise plateforme",
          ids,
          'Les assistants des autres entreprises suivent cette skill sans elles.'
        ),
    },
    warned: (code) => said('fr', 'La publication avertit', `${code}.`),
    choice: { question: 'Publier cette version\u00a0?', yes: 'Oui, publier' },
  },
  en: {
    intro: 'The assistant offers to publish a new version.',
    note: 'Release note',
    pitch: 'Pitch',
    what: ({ kind, id, version }) =>
      said(
        'en',
        `Publish version ${version} of ${KIND.en[kind]} ${id}`,
        'LePatron features will read it at once.'
      ),
    cases: ({ cases, failed, differs = 0 }) =>
      said(
        'en',
        'Test cases',
        `${cases} replayed, ${failed} failing, ${differs} differ.`
      ),
    notReplayed: (count) => said('en', 'Test cases not replayed', `${count}.`),
    missing: (ids) =>
      said('en', 'Feature skills without a test case', `${ids}.`),
    warnings: {
      [ConsumedWarningCodes.NOT_PUBLISHED]: (ids) =>
        sentences(
          'en',
          'These expertises consumed are not published',
          ids,
          'The assistant does not receive them until they are.'
        ),
      [ConsumedWarningCodes.PLATFORM_ONLY]: (ids) =>
        sentences(
          'en',
          'These expertises consumed are kept to the platform company',
          ids,
          'The assistants of the other companies follow this skill without them.'
        ),
    },
    warned: (code) => said('en', 'The publication warns of', `${code}.`),
    choice: { question: 'Publish this version?', yes: 'Yes, publish' },
  },
};

// A warning as a sentence: the one of its code, or the code itself.
function warningLine(language, { code, expertiseIds = [] }) {
  const words = PUBLICATION[language];
  const ids = expertiseIds.join(', ');
  if (words.warnings[code]) return words.warnings[code](ids);
  return words.warned(ids ? `${code} (${ids})` : code);
}

// A text the assistant gave, shown as its own; the draft's, as it is.
function textLine(language, label, text, byTheAssistant) {
  if (!text) return null;
  return byTheAssistant
    ? byAssistant(language, label, text)
    : said(language, label, quoted(language, text));
}

/**
 * The form of a publication, once its check is done.
 *
 * @param {'fr'|'en'} language
 * @param {Object} publication `kind`, `id`, `version`, `guard` (the counts
 *   the key carries), `warnings`, `releaseNotes` and `pitch`, and `given`:
 *   which of them the assistant gave (`{ releaseNotes, pitch }`)
 * @returns {{ message: string, question: string, yes: string, no: string }}
 */
function publicationForm(language, publication) {
  const words = PUBLICATION[language];
  const { guard, warnings = [], given = {} } = publication;
  const lines = [
    words.intro,
    textLine(
      language,
      words.note,
      publication.releaseNotes,
      given.releaseNotes
    ),
    textLine(language, words.pitch, publication.pitch, given.pitch),
    words.what(publication),
    words.cases(guard),
    guard.notReplayed && words.notReplayed(guard.notReplayed),
    guard.missing?.length && words.missing(guard.missing.join(', ')),
    ...warnings.map((warning) => warningLine(language, warning)),
  ];
  return formOf(language, lines, words.choice);
}

module.exports = { publicationForm };
