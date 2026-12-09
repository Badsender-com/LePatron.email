'use strict';

// The form of an opening, or of a closing, to every company (ADR 0035): the
// version opened, the pitch every company will read, the expertises that
// open with a skill, and what the change leaves behind.

const {
  KIND,
  byAssistant,
  quoted,
  said,
  formOf,
} = require('./mcp-form-words.js');

// Said in an answer, when what the change leaves behind could not be read.
const WARNING_UNCHECKED = 'WARNING_UNCHECKED';

const ids = (items, idField) => items.map((item) => item[idField]).join(', ');

const OPENING = {
  fr: {
    open: ({ kind, id, reads }) =>
      said(
        'fr',
        `Ouvrir à toutes les entreprises ${KIND.fr[kind]} ${id}`,
        `leurs assistants liront sa version ${reads}.`
      ),
    alreadyOpen: ({ id, reads }) =>
      `La skill ${id} est déjà ouverte à toutes les entreprises, en version ${reads}.`,
    close: ({ kind, id, reads }) =>
      said(
        'fr',
        `Réserver à nouveau à l'entreprise plateforme ${KIND.fr[kind]} ${id} (version ${reads})`,
        'les autres entreprises ne la liront plus.'
      ),
    toOpen: (expertiseIds) =>
      said(
        'fr',
        "S'ouvrent avec elle, et s'appliquent aussitôt dans l'éditeur de toutes les entreprises",
        `${expertiseIds.join(', ')}.`
      ),
    pitch: 'Présentation que toutes les entreprises liront',
    kept: (items) =>
      said(
        'fr',
        "Restent réservées à l'entreprise plateforme",
        `${ids(items, 'expertiseId')}.`
      ),
    losing: (items) =>
      said(
        'fr',
        'Ces skills ouvertes à toutes les entreprises ne la recevront plus',
        `${ids(items, 'skillId')}.`
      ),
    unchecked:
      "Ce que ce changement laisse derrière lui n'a pas pu être vérifié.",
    openChoice: {
      question: 'Ouvrir à toutes les entreprises\u00a0?',
      yes: 'Oui, ouvrir',
    },
    closeChoice: {
      question: "Réserver à l'entreprise plateforme\u00a0?",
      yes: 'Oui, réserver',
    },
  },
  en: {
    open: ({ kind, id, reads }) =>
      said(
        'en',
        `Open ${KIND.en[kind]} ${id} to every company`,
        `their assistants will read its version ${reads}.`
      ),
    alreadyOpen: ({ id, reads }) =>
      `The skill ${id} is already open to every company, at version ${reads}.`,
    close: ({ kind, id, reads }) =>
      said(
        'en',
        `Keep ${KIND.en[kind]} ${id} (version ${reads}) to the platform company again`,
        'the other companies will no longer read it.'
      ),
    toOpen: (expertiseIds) =>
      said(
        'en',
        'Opening with it, and applied at once in the editor of every company',
        `${expertiseIds.join(', ')}.`
      ),
    pitch: 'Pitch every company will read',
    kept: (items) =>
      said(
        'en',
        'Still kept to the platform company',
        `${ids(items, 'expertiseId')}.`
      ),
    losing: (items) =>
      said(
        'en',
        'These task skills open to every company will no longer receive it',
        `${ids(items, 'skillId')}.`
      ),
    unchecked: 'What this change leaves behind could not be checked.',
    openChoice: { question: 'Open to every company?', yes: 'Yes, open' },
    closeChoice: {
      question: 'Keep to the platform company?',
      yes: 'Yes, keep it',
    },
  },
};

// The pitch every company reads once it is open: the assistant's, shown as
// its own, or the item's.
function pitchLine(language, { opening, pitch, itemPitch }) {
  const words = OPENING[language];
  if (!opening) return null;
  if (pitch !== undefined) return byAssistant(language, words.pitch, pitch);
  return itemPitch
    ? said(language, words.pitch, quoted(language, itemPitch))
    : null;
}

/**
 * The form of an opening, or of a closing, to every company.
 *
 * @param {'fr'|'en'} language
 * @param {Object} change `kind`, `id`, `reads`, `opening`, `alreadyOpen`
 *   (only expertises open with the skill), `toOpen`, `pitch` (given by the
 *   assistant) and `itemPitch`, and what it leaves behind:
 *   `platformOnlyExpertises`, `openTaskSkills`, `warnings`
 * @returns {{ message: string, question: string, yes: string, no: string }}
 */
function openingForm(language, change) {
  const words = OPENING[language];
  const toOpen = change.toOpen || [];
  const kept = change.platformOnlyExpertises || [];
  const losing = change.openTaskSkills || [];
  const unchecked = (change.warnings || []).some(
    (w) => w.code === WARNING_UNCHECKED
  );
  let what = words.close(change);
  if (change.opening) {
    what = change.alreadyOpen ? words.alreadyOpen(change) : words.open(change);
  }
  const lines = [
    pitchLine(language, change),
    what,
    toOpen.length && words.toOpen(toOpen),
    kept.length && words.kept(kept),
    losing.length && words.losing(losing),
    unchecked && words.unchecked,
  ];
  return formOf(
    language,
    lines,
    change.opening ? words.openChoice : words.closeChoice
  );
}

module.exports = { openingForm, WARNING_UNCHECKED };
