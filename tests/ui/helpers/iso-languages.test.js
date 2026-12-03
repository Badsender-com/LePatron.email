'use strict';

// The AI screens offer the same ISO 639-1 languages as the taxonomy and the
// server, named in the reader's language.

const {
  isoLanguageOptions,
} = require('../../../packages/ui/helpers/iso-languages.js');
const {
  LANGUAGE_CODES,
} = require('../../../packages/shared/locale/locale-codes.js');

describe('ISO languages of the AI screens', () => {
  it('offers the codes of the shared list, in its order', () => {
    expect(isoLanguageOptions('fr').map((option) => option.value)).toEqual([
      ...LANGUAGE_CODES,
    ]);
  });

  it('names each language in the reader’s language, after its code', () => {
    const french = isoLanguageOptions('fr').find((o) => o.value === 'de');
    const english = isoLanguageOptions('en').find((o) => o.value === 'de');
    expect(french.text).toBe('de — Allemand');
    expect(english.text).toBe('de — German');
  });

  it('names the languages in French when no reader’s language is given', () => {
    const option = isoLanguageOptions().find((o) => o.value === 'fr');
    expect(option.text).toBe('fr — Français');
  });

  it('gives every language a name, not its code again', () => {
    isoLanguageOptions('fr').forEach(({ value, text }) => {
      expect(text).not.toBe(`${value} — ${value}`);
    });
  });
});
