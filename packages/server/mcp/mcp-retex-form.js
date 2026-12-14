'use strict';

// The form of a retex a user approves (ADR 0035): what it says, as the
// assistant wrote it, then what it is about, as the server checked it.

const {
  KIND,
  byAssistant,
  flat,
  quoted,
  said,
  formOf,
} = require('./mcp-form-words.js');

const RETEX = {
  fr: {
    intro:
      "L'assistant propose d'envoyer ce retour d'expérience à l'entreprise plateforme.",
    about: ({ kind, id }) => `Sur ${KIND.fr[kind]} ${id}`,
    section: (section) => `, section ${section}`,
    know: 'Savoir-faire',
    passage: 'Passage',
    recommended: 'Recommandé',
    decided: 'Décidé',
    why: 'Pourquoi',
    missing: 'Manquait',
    brought: 'Apporté',
    source: 'Source',
    choice: {
      question: "Envoyer ce retour d'expérience\u00a0?",
      yes: 'Oui, envoyer',
    },
  },
  en: {
    intro: 'The assistant offers to send this retex to the platform company.',
    about: ({ kind, id }) => `About ${KIND.en[kind]} ${id}`,
    section: (section) => `, section ${section}`,
    know: 'Know-how',
    passage: 'Passage',
    recommended: 'Recommended',
    decided: 'Decided',
    why: 'Why',
    missing: 'Missing',
    brought: 'Brought',
    source: 'Source',
    choice: { question: 'Send this retex?', yes: 'Yes, send' },
  },
};

const RETEX_FIELDS = {
  divergence: ['recommended', 'decided', 'why'],
  complement: ['missing', 'brought', 'source'],
};

// What the retex is about: a skill or an expertise, and its section, or a
// kind of know-how and the part of the email.
function aboutLine(language, retex) {
  const words = RETEX[language];
  if (retex.about) {
    const section = retex.section ? words.section(flat(retex.section)) : '';
    return `${words.about(retex.about)}${section}.`;
  }
  const part = retex.part ? `, ${flat(retex.part)}` : '';
  return said(language, words.know, `${retex.category}${part}.`);
}

/**
 * The form of a retex a user approves.
 *
 * @param {'fr'|'en'} language
 * @param {Object} retex as the assistant wrote it, its passage checked
 * @returns {{ message: string, question: string, yes: string, no: string }}
 */
function retexForm(language, retex) {
  const words = RETEX[language];
  const lines = [
    words.intro,
    ...RETEX_FIELDS[retex.kind]
      .filter((field) => retex[field])
      .map((field) => byAssistant(language, words[field], retex[field])),
    aboutLine(language, retex),
    retex.quote && said(language, words.passage, quoted(language, retex.quote)),
  ];
  return formOf(language, lines, words.choice);
}

module.exports = { retexForm };
