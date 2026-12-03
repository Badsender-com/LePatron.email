import { LANGUAGE_CODES } from '../../shared/locale/locale-codes.js';

/**
 * The ISO 639-1 languages the AI screens offer (the languages an expertise
 * applies to, the language filter of the playground). The codes are the
 * shared list the taxonomy and the server read; the names come from
 * `Intl.DisplayNames` in the reader's language, French then English when it
 * names nothing. Options render as "fr — Français", sorted by code.
 */

const capitalise = (text) => text.charAt(0).toUpperCase() + text.slice(1);

/**
 * @param {string} [lang] the reader's language
 * @returns {Array<{value: string, text: string}>}
 */
export function isoLanguageOptions(lang = 'fr') {
  const names = new Intl.DisplayNames([lang, 'fr', 'en'], {
    type: 'language',
  });
  return LANGUAGE_CODES.map((code) => ({
    value: code,
    text: `${code} — ${capitalise(names.of(code) || code)}`,
  }));
}
