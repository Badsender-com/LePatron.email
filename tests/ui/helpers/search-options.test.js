'use strict';

// A long list of options is searched by the name or the code of an option,
// whatever the case and the accents of what is typed.

const {
  normalizeSearch,
  matchesSearch,
} = require('../../../packages/ui/helpers/search-options.js');

const BELGIUM = { value: 'BE', text: 'Belgique (BE)' };
const FRENCH = { value: 'fr', text: 'fr — Français' };

describe('search of a list of options', () => {
  it('reads a text without its case nor its accents', () => {
    expect(normalizeSearch('Éwé')).toBe('ewe');
    expect(normalizeSearch(null)).toBe('');
  });

  it('finds an option by its code', () => {
    expect(matchesSearch(BELGIUM, 'BE')).toBe(true);
    expect(matchesSearch(BELGIUM, 'be')).toBe(true);
  });

  it('finds an option by its name, accents or not', () => {
    expect(matchesSearch(BELGIUM, 'belg')).toBe(true);
    expect(matchesSearch(FRENCH, 'francais')).toBe(true);
    expect(matchesSearch(FRENCH, 'FRANÇ')).toBe(true);
  });

  it('leaves out an option that holds nothing typed', () => {
    expect(matchesSearch(BELGIUM, 'france')).toBe(false);
  });

  it('keeps every option while nothing is typed', () => {
    expect(matchesSearch(BELGIUM, '')).toBe(true);
    expect(matchesSearch(BELGIUM, null)).toBe(true);
  });
});
