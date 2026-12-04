'use strict';

// The words of the forms the person confirms in their client (ADR 0035), in
// the language of their LePatron account: the client shows them as they are,
// with no model to translate them. Versions, counts and identifiers read in
// any language.

const KIND = {
  fr: { skill: 'la skill', expertise: "l'expertise" },
  en: { skill: 'the skill', expertise: 'the expertise' },
};

const list = (items, idField) => items.map((item) => item[idField]).join(', ');

const OPENING = {
  fr: {
    open: ({ kind, id, reads }) =>
      `Ouvrir à toutes les sociétés ${KIND.fr[kind]} ${id} : leurs assistants liront sa version ${reads}.`,
    close: ({ kind, id, reads }) =>
      `Réserver à nouveau à l'entreprise plateforme ${KIND.fr[kind]} ${id} (version ${reads}) : les autres sociétés ne la liront plus.`,
    kept: (items) =>
      `Restent réservées à l'entreprise plateforme : ${list(
        items,
        'expertiseId'
      )}.`,
    losing: (items) =>
      `Ces skills ouvertes à toutes les sociétés ne la recevront plus : ${list(
        items,
        'skillId'
      )}.`,
    titleOpen: 'Ouvrir à toutes les sociétés',
    titleClose: "Réserver à l'entreprise plateforme",
  },
  en: {
    open: ({ kind, id, reads }) =>
      `Open ${KIND.en[kind]} ${id} to every company: their assistants will read its version ${reads}.`,
    close: ({ kind, id, reads }) =>
      `Keep ${KIND.en[kind]} ${id} (version ${reads}) to the platform company again: the other companies will no longer read it.`,
    kept: (items) =>
      `Still kept to the platform company: ${list(items, 'expertiseId')}.`,
    losing: (items) =>
      `These task skills open to every company will no longer receive it: ${list(
        items,
        'skillId'
      )}.`,
    titleOpen: 'Open to every company',
    titleClose: 'Keep to the platform company',
  },
};

/**
 * The form of an opening, or of a closing, to every company.
 *
 * @param {'fr'|'en'} language
 * @param {Object} change `kind`, `id`, `reads`, `opening`, and what it
 *   leaves behind: `platformOnlyExpertises`, `openTaskSkills`
 * @returns {{ message: string, title: string }}
 */
function openingForm(language, change) {
  const words = OPENING[language];
  const kept = change.platformOnlyExpertises || [];
  const losing = change.openTaskSkills || [];
  const lines = [
    change.opening ? words.open(change) : words.close(change),
    ...(kept.length ? [words.kept(kept)] : []),
    ...(losing.length ? [words.losing(losing)] : []),
  ];
  return {
    message: lines.join('\n\n'),
    title: change.opening ? words.titleOpen : words.titleClose,
  };
}

module.exports = { openingForm };
