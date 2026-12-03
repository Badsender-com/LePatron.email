'use strict';

const {
  resolveEmailLocale,
} = require('../taxonomy/services/email-locale.service.js');
const {
  languageValuesFor,
  NOT_FOUND,
  AMBIGUOUS,
} = require('../taxonomy/services/language-value.service.js');

/**
 * What the email's locale changes in the AI translation (ADR-0023): the source
 * language it starts from, and the language value the translated copy carries.
 */
module.exports = {
  sourceLanguageFor,
  detectSourceLanguage,
  copyLanguageValues,
  NOT_FOUND,
  AMBIGUOUS,
};

/**
 * The language a translation starts from: the one the user chose, otherwise
 * the email's own, otherwise a guess from the markup as before.
 *
 * @param {Object} params
 * @param {Object} params.mailing
 * @param {string} [params.requested] the user's choice, `auto` for none
 * @param {Function} [params.detect] the fallback guess, from the mailing
 * @param {Array|Function} [params.sourceLanguages] the group's translation
 *   languages (`fr`, `en-gb`), the list the dialog offers as sources, or a
 *   function reading them: the email's language is only sent as a source when
 *   its base language is among them, so a language the group does not translate
 *   (`lb`) falls back to the guess rather than failing the job. An empty list
 *   restricts nothing.
 * @returns {Promise<string>} a language code, or `auto`
 */
async function sourceLanguageFor({
  mailing,
  requested,
  detect = detectSourceLanguage,
  sourceLanguages,
}) {
  if (requested && requested !== 'auto') return requested;
  // An email with no value has no language to read: no lookup.
  if ((mailing._taxonomyItems || []).length > 0) {
    const { language } = await resolveEmailLocale({ mailing });
    // ISO 639-1, the code the providers take as a source.
    if (language && (await takesAsSource(sourceLanguages, language))) {
      return language;
    }
  }
  return detect(mailing);
}

// Whether the email's language is among the group's translation languages,
// by its base language (`fr` matches `fr` and `fr-ca`). No list, or an empty
// one, restricts nothing.
async function takesAsSource(sourceLanguages, language) {
  if (!sourceLanguages) return true;
  const list =
    (typeof sourceLanguages === 'function'
      ? await sourceLanguages()
      : sourceLanguages) || [];
  if (list.length === 0) return true;
  return list.some(
    (code) => String(code).split('-')[0].toLowerCase() === language
  );
}

/**
 * Guess the source language from the `lang` of the email's preview, by its
 * base language: `fr-BE` reads `fr`, `pt-BR` reads `pt`.
 *
 * @param {Object} mailing
 * @returns {string} a two- or three-letter code, or `auto`
 */
function detectSourceLanguage(mailing) {
  if (mailing.previewHtml) {
    const langMatch = mailing.previewHtml.match(
      /<html[^>]*\slang=["']([a-z]{2,3})(?:-[a-z0-9]+)*["']/i
    );
    if (langMatch) {
      return langMatch[1].toLowerCase();
    }
  }
  return 'auto';
}

/**
 * The values a copy translated into `targetLanguage` carries: the taxonomy
 * decides which value says the target language
 * (taxonomy/services/language-value.service.js).
 *
 * @param {Object} params
 * @param {Object} params.mailing the source, untouched
 * @param {string} params.targetLanguage a translation code, `nl`, `en-gb`
 * @returns {Promise<{taxonomyItemIds: Array, warning: (string|null)}>}
 */
function copyLanguageValues({ mailing, targetLanguage }) {
  return languageValuesFor({ mailing, targetLanguage });
}
