'use strict';

// The AI screens offer the same ISO 639-1 languages as the taxonomy and the
// server, named in the reader's language.

const {
  isoLanguageOptions,
} = require('../../../packages/ui/helpers/iso-languages.js');
const {
  LANGUAGE_CODES,
} = require('../../../packages/shared/locale/locale-codes.js');

// The names come from the running Node's ICU: computed here rather than
// written out, so a new ICU renaming a language breaks nothing.
function nameOf(lang, code) {
  const name = new Intl.DisplayNames([lang], { type: 'language' }).of(code);
  return name.charAt(0).toUpperCase() + name.slice(1);
}

describe('ISO languages of the AI screens', () => {
  it('offers the codes of the shared list, in its order', () => {
    expect(isoLanguageOptions('fr').map((option) => option.value)).toEqual([
      ...LANGUAGE_CODES,
    ]);
  });

  it('names each language in the reader’s language, after its code', () => {
    const french = isoLanguageOptions('fr').find((o) => o.value === 'de');
    const english = isoLanguageOptions('en').find((o) => o.value === 'de');
    expect(french.text).toBe(`de — ${nameOf('fr', 'de')}`);
    expect(english.text).toBe(`de — ${nameOf('en', 'de')}`);
    expect(french.text).not.toBe(english.text);
  });

  it('names the languages in French when no reader’s language is given', () => {
    const option = isoLanguageOptions().find((o) => o.value === 'fr');
    expect(option.text).toBe(`fr — ${nameOf('fr', 'fr')}`);
  });

  it('gives every language a name, not its code again', () => {
    isoLanguageOptions('fr').forEach(({ value, text }) => {
      expect(text).not.toBe(`${value} — ${value}`);
    });
  });
});
