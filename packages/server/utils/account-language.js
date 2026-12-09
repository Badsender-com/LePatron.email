'use strict';

const logger = require('./logger.js');

// The languages the server writes to a person in: an email about their
// account, a form their assistant's client shows them (ADR 0035).
const LANGUAGES = ['fr', 'en'];
const FALLBACK_LANGUAGE = 'en';

/**
 * The language of an account, as the server writes to it: the account's when
 * the application translates it, English otherwise. An untranslated language
 * is logged, so it is not mistaken for a choice.
 *
 * @param {string} [lang] the account's
 * @returns {'fr'|'en'}
 */
function resolveLanguage(lang) {
  // `fr-FR` and `FR` are French. The value is a free string of the account:
  // it is logged quoted and cut, never raw.
  const base =
    typeof lang === 'string' ? lang.trim().toLowerCase().split(/[-_]/)[0] : '';
  if (LANGUAGES.includes(base)) return base;
  if (lang) {
    logger.warn(
      `[language] ${JSON.stringify(
        String(lang).slice(0, 20)
      )} is not a translated language: written in ${FALLBACK_LANGUAGE}`
    );
  }
  return FALLBACK_LANGUAGE;
}

module.exports = { resolveLanguage, LANGUAGES, FALLBACK_LANGUAGE };
