'use strict';

const {
  resolveEmailLocale,
} = require('../taxonomy/services/email-locale.service.js');
const {
  languageValuesFor,
  NOT_FOUND,
  AMBIGUOUS,
} = require('../taxonomy/services/language-value.service.js');
const {
  publishedIdentifier,
} = require('../../shared/taxonomy/published-identifier.js');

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
 * The values a copy translated into `targetLanguage` carries, the taxonomy
 * deciding which value says the target language
 * (taxonomy/services/language-value.service.js), and its content once it
 * follows that value.
 *
 * @param {Object} params
 * @param {Object} params.mailing the source, untouched
 * @param {string} params.targetLanguage a translation code, `nl`, `en-gb`
 * @param {Object} [params.data] the copy's content, untouched
 * @returns {Promise<{taxonomyItemIds: Array, warning: (string|null), data: (Object|undefined), locale: (string|null|undefined)}>}
 *   `data` and `locale` only when the language value changed
 */
async function copyLanguageValues({ mailing, targetLanguage, data }) {
  const { taxonomyItemIds, warning, followed } = await languageValuesFor({
    mailing,
    targetLanguage,
  });
  if (!followed) return { taxonomyItemIds, warning };
  return {
    taxonomyItemIds,
    warning,
    data: followLanguageInData(data, followed),
    locale: followed.locale,
  };
}

/**
 * The copy's content in its language: where the content holds them, the
 * email's locale and the value of the dimension deciding it are written as
 * the editor publishes them (editor utils/governance-values.js), emptied when
 * the copy has none. A template that does not read them gets nothing new.
 */
function followLanguageInData(
  data,
  { dimensionName, value, locale, publishesLocale }
) {
  if (!data || typeof data !== 'object') return data;
  const holds = (key) => Object.prototype.hasOwnProperty.call(data, key);
  const followed = { ...data };
  if (publishesLocale && holds('locale')) followed.locale = locale || '';
  if (holds(dimensionName)) {
    followed[dimensionName] = value ? publishedIdentifier(value) : '';
  }
  return followed;
}
