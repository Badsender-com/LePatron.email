'use strict';

// Acceptance tests of the locale the editor publishes to a template (epic
// #1501, ADR-0023): under `locale`, computed from the values chosen in the email
// settings with the rule the server applies, so a template writes its
// `<html lang>` from it.

const MARKET = {
  name: 'market',
  role: 'country',
  values: [
    { id: 'be', canonicalType: 'be', code: 'BE' },
    { id: 'ca', canonicalType: 'ca', code: 'CA' },
  ],
};

const LANGUAGE = {
  name: 'language',
  role: 'language',
  parentName: 'market',
  values: [
    { id: 'fr', canonicalType: 'fr', code: 'fr' },
    { id: 'multi', canonicalType: 'multi' },
  ],
};

const MARKET_LANGUAGE = {
  name: 'marketLanguage',
  role: 'locale',
  values: [{ id: 'ch_de', canonicalType: 'ch_de', code: 'de-CH' }],
};

// Turned on by #1505 (the template receives the locale)
describe('publishing the locale to the template', () => {
  let governanceValues;

  beforeAll(() => {
    ({
      governanceValues,
    } = require('../../packages/editor/src/js/utils/governance-values.js'));
  });

  const localeOf = (dimensions, selections) =>
    governanceValues({ dimensions, selections }).values.locale;

  it('publishes the locale of the values chosen', () => {
    expect(localeOf([MARKET, LANGUAGE], { market: 'be', language: 'fr' })).toBe(
      'fr-BE'
    );
    expect(localeOf([MARKET, LANGUAGE], { language: 'fr' })).toBe('fr');
  });

  it('follows a change of market, live', () => {
    expect(localeOf([MARKET, LANGUAGE], { market: 'ca', language: 'fr' })).toBe(
      'fr-CA'
    );
  });

  it('lets a dimension with the locale role decide alone', () => {
    expect(
      localeOf([MARKET, LANGUAGE, MARKET_LANGUAGE], {
        market: 'be',
        language: 'fr',
        marketLanguage: 'ch_de',
      })
    ).toBe('de-CH');
  });

  it('composes the language and the country when the locale dimension has no value with a code', () => {
    const undecided = {
      ...MARKET_LANGUAGE,
      values: [...MARKET_LANGUAGE.values, { id: 'tbd', canonicalType: 'tbd' }],
    };

    expect(
      localeOf([MARKET, LANGUAGE, undecided], {
        market: 'be',
        language: 'fr',
      })
    ).toBe('fr-BE');
    expect(
      localeOf([MARKET, LANGUAGE, undecided], {
        market: 'be',
        language: 'fr',
        marketLanguage: 'tbd',
      })
    ).toBe('fr-BE');
  });

  it('publishes an empty locale when the language is unknown', () => {
    expect(
      localeOf([MARKET, LANGUAGE], { market: 'be', language: 'multi' })
    ).toBe('');
  });

  // The rule of a dimension's value (ADR-0015): the content keeps what it
  // holds until the email has a value that decides the locale.
  it('publishes no locale while no dimension with a role has had a value', () => {
    expect(
      governanceValues({ dimensions: [], selections: {} }).values
    ).not.toHaveProperty('locale');
    expect(
      governanceValues({ dimensions: [MARKET, LANGUAGE], selections: {} })
        .values
    ).not.toHaveProperty('locale');
  });

  it('publishes an empty locale once the writer emptied the language', () => {
    expect(
      governanceValues({
        dimensions: [MARKET, LANGUAGE],
        selections: { language: '' },
        valued: ['language'],
      }).values.locale
    ).toBe('');
  });

  it('reads no locale from a deactivated dimension', () => {
    expect(
      localeOf([MARKET, { ...LANGUAGE, isActive: false }], {
        market: 'be',
        language: 'fr',
      })
    ).toBe('');
  });

  it('never lets a design token named locale shadow it', () => {
    const brand = {
      name: 'brand',
      values: [{ id: 'a', tokens: { locale: 'xx' } }],
    };

    expect(
      localeOf([MARKET, LANGUAGE, brand], {
        market: 'be',
        language: 'fr',
        brand: 'a',
      })
    ).toBe('fr-BE');
  });

  it('keeps publishing each dimension under its own name', () => {
    const { values } = governanceValues({
      dimensions: [MARKET, LANGUAGE],
      selections: { market: 'be', language: 'fr' },
    });

    expect(values).toMatchObject({ market: 'be', language: 'fr' });
  });
});

describe('a company dimension named locale, declared before the name was reserved', () => {
  const {
    governanceValues,
  } = require('../../packages/editor/src/js/utils/governance-values.js');

  it('keeps publishing the company dimension: the application does not take its place', () => {
    const legacy = {
      name: 'locale',
      values: [{ id: 'x', canonicalType: 'bel_fr' }],
    };

    expect(
      governanceValues({
        dimensions: [MARKET, LANGUAGE, legacy],
        selections: { market: 'be', language: 'fr', locale: 'x' },
      }).values.locale
    ).toBe('bel_fr');
  });
});

// #1511: from the values chosen to the content of the template, the way the
// editor chains them.
describe('the locale reaching the template content', () => {
  const ko = require('knockout');
  const {
    governanceValues,
  } = require('../../packages/editor/src/js/utils/governance-values.js');
  const {
    publishToTemplate,
  } = require('../../packages/editor/src/js/utils/publish-to-template.js');

  const publish = (content, selections) =>
    publishToTemplate(
      content,
      governanceValues({ dimensions: [MARKET, LANGUAGE], selections }).values
    );

  it('writes the composed locale into a template declaring it', () => {
    const content = { locale: ko.observable('en'), title: ko.observable('Hi') };

    const { applied } = publish(content, { market: 'be', language: 'fr' });

    expect(content.locale()).toBe('fr-BE');
    expect(applied).toContain('locale');
    expect(content.title()).toBe('Hi');
  });

  it('leaves a template that does not declare it alone', () => {
    const content = { title: ko.observable('Hi') };

    const { applied } = publish(content, { market: 'be', language: 'fr' });

    expect(content).not.toHaveProperty('locale');
    expect(applied).not.toContain('locale');
    expect(content.title()).toBe('Hi');
  });
});
