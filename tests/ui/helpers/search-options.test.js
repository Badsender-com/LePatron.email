'use strict';

// A long list of options is searched by the name or the code of an option,
// whatever the case and the accents of what is typed.

const {
  normalizeSearch,
  matchesSearch,
  rankBySearch,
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

  describe('order of the options found', () => {
    const BENIN = { value: 'BJ', text: 'Bénin (BJ)' };
    const BERMUDA = { value: 'BM', text: 'Bermudes (BM)' };
    const ALBANIA = { value: 'AL', text: 'Albanie (AL)' };
    const BENGALI = { value: 'bn', text: 'bn — Bengali' };
    const BELARUSIAN = { value: 'be', text: 'be — Biélorusse' };
    const FRENCH_BELGIUM = { value: 'fr-BE', text: 'Français (Belgique)' };
    const FRENCH_FRANCE = { value: 'fr-FR', text: 'Français (France)' };

    it('puts the option whose code is typed first, whatever the case', () => {
      const items = [BENIN, BERMUDA, BELGIUM];
      expect(rankBySearch(items, 'BE')[0]).toBe(BELGIUM);
      expect(rankBySearch(items, 'be')[0]).toBe(BELGIUM);
      expect(rankBySearch([FRENCH_FRANCE, FRENCH_BELGIUM], 'fr-be')[0]).toBe(
        FRENCH_BELGIUM
      );
    });

    it('puts the codes starting with what is typed before the names', () => {
      const items = [BENGALI, BELGIUM, BENIN, BELARUSIAN];
      expect(rankBySearch(items, 'b').map((item) => item.value)).toEqual([
        'bn',
        'BE',
        'BJ',
        'be',
      ]);
      expect(
        rankBySearch([FRENCH_BELGIUM, BENIN, FRENCH_FRANCE], 'fr').map(
          (item) => item.value
        )
      ).toEqual(['fr-BE', 'fr-FR', 'BJ']);
    });

    it('keeps the list order inside each group', () => {
      const items = [BENIN, BERMUDA, ALBANIA, BELGIUM, BELARUSIAN];
      expect(rankBySearch(items, 'be').map((item) => item.value)).toEqual([
        'BE',
        'be',
        'BJ',
        'BM',
        'AL',
      ]);
    });

    it('keeps the list as it is while nothing is typed', () => {
      const items = [BENIN, BELGIUM];
      expect(rankBySearch(items, '')).toBe(items);
      expect(rankBySearch(items, null)).toBe(items);
    });
  });
});
