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

const warningsOf = (warnings) =>
  warnings
    .map((w) =>
      w.expertiseIds?.length
        ? `${w.code} (${w.expertiseIds.join(', ')})`
        : w.code
    )
    .join(', ');

const PUBLICATION = {
  fr: {
    what: ({ kind, id, version }) =>
      `Publier la version ${version} de ${KIND.fr[kind]} ${id} : les fonctionnalités de LePatron la liront aussitôt.`,
    cases: ({ cases, failed }) =>
      `Cas de test rejoués : ${cases}, dont ${failed} en échec.`,
    notReplayed: (count) => `Cas de test non rejoués : ${count}.`,
    missing: (ids) => `Skills de fonctionnalité sans cas de test : ${ids}.`,
    warnings: (codes) => `La publication avertit : ${codes}.`,
    note: (text) => `Note de version : ${text}`,
    title: 'Publier cette version',
  },
  en: {
    what: ({ kind, id, version }) =>
      `Publish version ${version} of ${KIND.en[kind]} ${id}: LePatron features will read it at once.`,
    cases: ({ cases, failed }) =>
      `Test cases replayed: ${cases}, ${failed} of them failing.`,
    notReplayed: (count) => `Test cases not replayed: ${count}.`,
    missing: (ids) => `Feature skills without a test case: ${ids}.`,
    warnings: (codes) => `The publication warns of: ${codes}.`,
    note: (text) => `Release note: ${text}`,
    title: 'Publish this version',
  },
};

/**
 * The form of a publication, once its check is done: the version, the test
 * cases replayed and how many fail, what the publication warns of, and the
 * release note, in French as the skills are.
 *
 * @param {'fr'|'en'} language
 * @param {Object} publication `kind`, `id`, `version`, `guard` (the counts
 *   the key carries), `warnings`, `releaseNotes`
 * @returns {{ message: string, title: string }}
 */
function publicationForm(language, publication) {
  const words = PUBLICATION[language];
  const { guard, warnings = [], releaseNotes } = publication;
  const lines = [
    words.what(publication),
    words.cases(guard),
    ...(guard.notReplayed ? [words.notReplayed(guard.notReplayed)] : []),
    ...(guard.missing?.length ? [words.missing(guard.missing.join(', '))] : []),
    ...(warnings.length ? [words.warnings(warningsOf(warnings))] : []),
    ...(releaseNotes ? [words.note(releaseNotes)] : []),
  ];
  return { message: lines.join('\n\n'), title: words.title };
}

const RETEX = {
  fr: {
    intro:
      "L'assistant propose d'envoyer ce retour d'expérience à l'entreprise plateforme.",
    about: ({ kind, id }, anchor) =>
      `Sur ${KIND.fr[kind]} ${id}${anchor ? ` (${anchor})` : ''}.`,
    know: (category, part) =>
      `Savoir-faire : ${category}${part ? `, ${part}` : ''}.`,
    recommended: 'Recommandé',
    decided: 'Décidé',
    why: 'Pourquoi',
    missing: 'Manquait',
    brought: 'Apporté',
    source: 'Source',
    title: 'Envoyer ce retour',
  },
  en: {
    intro: 'The assistant offers to send this retex to the platform company.',
    about: ({ kind, id }, anchor) =>
      `About ${KIND.en[kind]} ${id}${anchor ? ` (${anchor})` : ''}.`,
    know: (category, part) =>
      `Know-how: ${category}${part ? `, ${part}` : ''}.`,
    recommended: 'Recommended',
    decided: 'Decided',
    why: 'Why',
    missing: 'Missing',
    brought: 'Brought',
    source: 'Source',
    title: 'Send this retex',
  },
};

const RETEX_FIELDS = {
  divergence: ['recommended', 'decided', 'why'],
  complement: ['missing', 'brought', 'source'],
};

/**
 * The form of a retex a user approves: what it says, in their words, and
 * the passage it is about.
 *
 * @param {'fr'|'en'} language
 * @param {Object} retex as the assistant wrote it
 * @returns {{ message: string, title: string }}
 */
function retexForm(language, retex) {
  const words = RETEX[language];
  const anchor = retex.section || (retex.quote && `« ${retex.quote} »`);
  const lines = [
    words.intro,
    retex.about
      ? words.about(retex.about, anchor)
      : words.know(retex.category, retex.part),
    ...RETEX_FIELDS[retex.kind]
      .filter((field) => retex[field])
      .map((field) => `${words[field]} : ${retex[field]}`),
  ];
  return { message: lines.join('\n\n'), title: words.title };
}

module.exports = { openingForm, publicationForm, retexForm };
