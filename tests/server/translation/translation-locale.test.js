'use strict';

// Acceptance tests of what the email's locale changes in the AI translation
// (epic #1501, ADR-0023): the source language it starts from, and the language
// value the translated copy carries.

jest.mock('../../../packages/server/common/models.common.js', () =>
  require('../../helpers/taxonomy-world.js').fakeTaxonomyModels()
);
jest.mock('../../../packages/server/utils/logger.js', () => ({
  log: jest.fn(),
  warn: jest.fn(),
  error: jest.fn(),
}));

const models = require('../../../packages/server/common/models.common.js');
const {
  COMPANY_A,
  adminA,
  idOf,
  idsOf,
  resetTaxonomyModels,
} = require('../../helpers/taxonomy-world.js');
const dimensionService = require('../../../packages/server/taxonomy/services/dimension.service.js');
const taxonomyService = require('../../../packages/server/taxonomy/services/taxonomy.service.js');

const TRANSLATION_LOCALE =
  '../../../packages/server/translation/translation-locale.js';

const declare = (payload) =>
  dimensionService.createDimension({ user: adminA, payload });
const addValue = (type, payload) =>
  taxonomyService.createTaxonomyItem({ user: adminA, type, payload });

let belgium;
let canada;
let french;
let dutch;
let brandA;

async function givenLanguageUnderMarket() {
  await declare({ name: 'market', label: 'Marché', role: 'country' });
  await declare({
    name: 'language',
    label: 'Langue',
    role: 'language',
    parentName: 'market',
  });
  await declare({ name: 'brand', label: 'Marque' });
  belgium = await addValue('market', { label: 'Belgique', code: 'BE' });
  canada = await addValue('market', { label: 'Canada', code: 'CA' });
  french = await addValue('language', {
    label: 'Français',
    code: 'fr',
    parentIds: [idOf(belgium), idOf(canada)],
  });
  dutch = await addValue('language', {
    label: 'Néerlandais',
    code: 'nl',
    parentIds: [idOf(belgium)],
  });
  brandA = await addValue('brand', { label: 'Marque A' });
}

const email = (values = [], extra = {}) => ({
  _company: COMPANY_A,
  _taxonomyItems: values.map((value) => value._id),
  ...extra,
});

beforeEach(() => resetTaxonomyModels(models));

// Turned on by #1506 (the translation starts from the email's language)
describe('translation source language from the email', () => {
  let sourceLanguageFor;

  beforeAll(() => {
    // Required here: the module doesn't exist until #1506.
    ({ sourceLanguageFor } = require(TRANSLATION_LOCALE));
  });

  it("starts from the email's language, without detection", async () => {
    await givenLanguageUnderMarket();

    expect(
      await sourceLanguageFor({
        mailing: email([belgium, french], {
          previewHtml: '<html lang="en"><body></body></html>',
        }),
        requested: 'auto',
      })
    ).toBe('fr');
  });

  it('keeps detecting the language when the email has none', async () => {
    await givenLanguageUnderMarket();

    expect(
      await sourceLanguageFor({
        mailing: email([belgium], {
          previewHtml: '<html lang="de"><body></body></html>',
        }),
        requested: 'auto',
      })
    ).toBe('de');
    expect(
      await sourceLanguageFor({ mailing: email([belgium]), requested: 'auto' })
    ).toBe('auto');
  });

  it("falls back to detection when the group's translation languages leave out the email's", async () => {
    await givenLanguageUnderMarket();

    expect(
      await sourceLanguageFor({
        mailing: email([belgium, french], {
          previewHtml: '<html lang="de"><body></body></html>',
        }),
        requested: 'auto',
        sourceLanguages: ['en-gb', 'de', 'nl'],
      })
    ).toBe('de');
    expect(
      await sourceLanguageFor({
        mailing: email([belgium, french]),
        requested: 'auto',
        sourceLanguages: ['en-gb', 'fr'],
      })
    ).toBe('fr');
  });

  it("starts from the email's language when the group lists no translation language", async () => {
    await givenLanguageUnderMarket();

    expect(
      await sourceLanguageFor({
        mailing: email([belgium, french], {
          previewHtml: '<html lang="de"><body></body></html>',
        }),
        requested: 'auto',
        sourceLanguages: async () => [],
      })
    ).toBe('fr');
  });

  it('lets a source language the user chose win', async () => {
    await givenLanguageUnderMarket();

    expect(
      await sourceLanguageFor({
        mailing: email([belgium, french]),
        requested: 'nl',
      })
    ).toBe('nl');
  });
});

describe('translation source language guessed from the markup', () => {
  let detectSourceLanguage;

  beforeAll(() => {
    ({ detectSourceLanguage } = require(TRANSLATION_LOCALE));
  });

  it.each([
    ['fr-BE', 'fr'],
    ['fr', 'fr'],
    ['pt-BR', 'pt'],
    ['zh-Hant-TW', 'zh'],
    ['fil', 'fil'],
  ])('reads lang="%s" as %s', (lang, expected) => {
    expect(
      detectSourceLanguage({
        previewHtml: `<html lang="${lang}"><body></body></html>`,
      })
    ).toBe(expected);
  });

  it('guesses nothing without a lang', () => {
    expect(
      detectSourceLanguage({ previewHtml: '<html><body></body></html>' })
    ).toBe('auto');
  });
});

// Turned on by #1507 (the translated copy carries the target language value)
describe('translated copy: the language value follows', () => {
  let copyLanguageValues;

  beforeAll(() => {
    ({ copyLanguageValues } = require(TRANSLATION_LOCALE));
  });

  it('gives the copy the value of the target language, offered under the market', async () => {
    await givenLanguageUnderMarket();

    const { taxonomyItemIds, warning } = await copyLanguageValues({
      mailing: email([belgium, french, brandA]),
      targetLanguage: 'nl',
    });

    expect(idsOf(taxonomyItemIds).sort()).toEqual(
      [idOf(belgium), idOf(dutch), idOf(brandA)].sort()
    );
    expect(warning).toBeNull();
  });

  it('reads a regional target by its language: en-gb looks for en', async () => {
    await givenLanguageUnderMarket();
    const english = await addValue('language', {
      label: 'Anglais',
      code: 'en',
    });

    const { taxonomyItemIds } = await copyLanguageValues({
      mailing: email([canada, french]),
      targetLanguage: 'en-gb',
    });

    expect(idsOf(taxonomyItemIds).sort()).toEqual(
      [idOf(canada), idOf(english)].sort()
    );
  });

  it('carries no language when none is offered under the market, and says so', async () => {
    await givenLanguageUnderMarket();

    const { taxonomyItemIds, warning } = await copyLanguageValues({
      mailing: email([canada, french]),
      targetLanguage: 'nl',
    });

    expect(idsOf(taxonomyItemIds)).toEqual([idOf(canada)]);
    expect(warning).toBe('TRANSLATION_LANGUAGE_VALUE_NOT_FOUND');
  });

  it('carries no language when two values match, and says so', async () => {
    await givenLanguageUnderMarket();
    await addValue('language', {
      label: 'Néerlandais simplifié',
      code: 'nl',
      parentIds: [idOf(belgium)],
    });

    const { taxonomyItemIds, warning } = await copyLanguageValues({
      mailing: email([belgium, french]),
      targetLanguage: 'nl',
    });

    expect(idsOf(taxonomyItemIds)).toEqual([idOf(belgium)]);
    expect(warning).toBe('TRANSLATION_LANGUAGE_VALUE_AMBIGUOUS');
  });

  it('follows a locale role with the current country', async () => {
    await declare({
      name: 'marketLanguage',
      label: 'Marché-langue',
      role: 'locale',
    });
    const belgianFrench = await addValue('marketLanguage', {
      label: 'Belgique — français',
      code: 'fr-BE',
    });
    const belgianDutch = await addValue('marketLanguage', {
      label: 'Belgique — néerlandais',
      code: 'nl-BE',
    });
    await addValue('marketLanguage', {
      label: 'Pays-Bas — néerlandais',
      code: 'nl-NL',
    });

    const { taxonomyItemIds, warning } = await copyLanguageValues({
      mailing: email([belgianFrench]),
      targetLanguage: 'nl',
    });

    expect(idsOf(taxonomyItemIds)).toEqual([idOf(belgianDutch)]);
    expect(warning).toBeNull();
  });

  it('leaves the values alone for a company with no language role', async () => {
    await declare({ name: 'brand', label: 'Marque' });
    const brand = await addValue('brand', { label: 'Marque A' });

    const { taxonomyItemIds, warning } = await copyLanguageValues({
      mailing: email([brand]),
      targetLanguage: 'nl',
    });

    expect(idsOf(taxonomyItemIds)).toEqual([idOf(brand)]);
    expect(warning).toBeNull();
  });

  it('offers the values of a dimension under an email type the company has not declared everywhere, as the save does', async () => {
    await declare({
      name: 'language',
      label: 'Langue',
      role: 'language',
      parentName: 'emailType',
    });
    const french = await addValue('language', {
      label: 'Français',
      code: 'fr',
    });
    const dutch = await addValue('language', {
      label: 'Néerlandais',
      code: 'nl',
    });
    // A company whose email type is not seeded: the save no longer narrows the
    // language by it.
    await models.TaxonomyDimensions.deleteOne({
      _company: COMPANY_A,
      name: 'emailType',
    });

    const { taxonomyItemIds, warning } = await copyLanguageValues({
      mailing: email([french]),
      targetLanguage: 'nl',
    });

    expect(idsOf(taxonomyItemIds)).toEqual([idOf(dutch)]);
    expect(warning).toBeNull();
  });

  describe('a company with both a locale and a language dimension', () => {
    let belgianFrench;
    let belgianDutch;
    let frenchLanguage;
    let dutchLanguage;

    beforeEach(async () => {
      await declare({
        name: 'marketLanguage',
        label: 'Marché-langue',
        role: 'locale',
      });
      await declare({ name: 'language', label: 'Langue', role: 'language' });
      belgianFrench = await addValue('marketLanguage', {
        label: 'Belgique — français',
        code: 'fr-BE',
      });
      belgianDutch = await addValue('marketLanguage', {
        label: 'Belgique — néerlandais',
        code: 'nl-BE',
      });
      frenchLanguage = await addValue('language', {
        label: 'Français',
        code: 'fr',
      });
      dutchLanguage = await addValue('language', {
        label: 'Néerlandais',
        code: 'nl',
      });
    });

    it('replaces the locale of an email carrying one, and leaves its language', async () => {
      const { taxonomyItemIds, warning } = await copyLanguageValues({
        mailing: email([belgianFrench, frenchLanguage]),
        targetLanguage: 'nl',
      });

      expect(idsOf(taxonomyItemIds).sort()).toEqual(
        [idOf(frenchLanguage), idOf(belgianDutch)].sort()
      );
      expect(warning).toBeNull();
    });

    it('replaces the language of an email carrying no locale', async () => {
      const { taxonomyItemIds, warning } = await copyLanguageValues({
        mailing: email([frenchLanguage]),
        targetLanguage: 'nl',
      });

      expect(idsOf(taxonomyItemIds)).toEqual([idOf(dutchLanguage)]);
      expect(warning).toBeNull();
    });

    it('says nothing of the language the email carries when its locale has no match', async () => {
      const { taxonomyItemIds, warning } = await copyLanguageValues({
        mailing: email([belgianFrench, frenchLanguage]),
        targetLanguage: 'de',
      });

      expect(idsOf(taxonomyItemIds)).toEqual([idOf(frenchLanguage)]);
      expect(warning).toBe('TRANSLATION_LANGUAGE_VALUE_NOT_FOUND');
    });
  });

  it('copies an email carrying no value at all as it is, without a lookup', async () => {
    await declare({ name: 'language', label: 'Langue', role: 'language' });
    await addValue('language', { label: 'Néerlandais', code: 'nl' });
    const find = jest.spyOn(models.TaxonomyDimensions, 'find');

    const result = await copyLanguageValues({
      mailing: email([]),
      targetLanguage: 'nl',
      data: { locale: 'fr' },
    });

    expect(result).toEqual({ taxonomyItemIds: [], warning: null });
    expect(find).not.toHaveBeenCalled();
    find.mockRestore();
  });

  it('says nothing for an email carrying no language value', async () => {
    await givenLanguageUnderMarket();

    const { taxonomyItemIds, warning } = await copyLanguageValues({
      mailing: email([canada, brandA]),
      targetLanguage: 'nl',
    });

    expect(idsOf(taxonomyItemIds).sort()).toEqual(
      [idOf(canada), idOf(brandA)].sort()
    );
    expect(warning).toBeNull();
  });

  describe("the copy's content follows its language", () => {
    it('rewrites the locale and the language the template reads, and only those it holds', async () => {
      await givenLanguageUnderMarket();
      const flemish = await addValue('language', {
        label: 'Flamand',
        code: 'nl',
        canonicalType: 'flemish',
        parentIds: [idOf(canada)],
      });
      const data = { locale: 'fr-CA', language: 'french', title: 'Bonjour' };

      const result = await copyLanguageValues({
        mailing: email([canada, french]),
        targetLanguage: 'nl',
        data,
      });

      expect(idsOf(result.taxonomyItemIds).sort()).toEqual(
        [idOf(canada), idOf(flemish)].sort()
      );
      expect(result.data).toEqual({
        locale: 'nl-CA',
        language: 'flemish',
        title: 'Bonjour',
      });
      expect(result.locale).toBe('nl-CA');
      // The content handed in is the translated copy's, never changed.
      expect(data.locale).toBe('fr-CA');
    });

    it('adds nothing to a content that holds neither', async () => {
      await givenLanguageUnderMarket();

      const { data } = await copyLanguageValues({
        mailing: email([belgium, french]),
        targetLanguage: 'nl',
        data: { title: 'Bonjour' },
      });

      expect(data).toEqual({ title: 'Bonjour' });
    });

    it('empties them when the copy carries no language any more', async () => {
      await givenLanguageUnderMarket();

      const result = await copyLanguageValues({
        mailing: email([canada, french]),
        targetLanguage: 'de',
        data: { locale: 'fr-CA', language: 'french' },
      });

      expect(result.data).toEqual({ locale: '', language: '' });
      expect(result.locale).toBeNull();
    });

    it("leaves a company's own `locale` dimension to its value", async () => {
      await declare({ name: 'language', label: 'Langue', role: 'language' });
      // Declared before the name was reserved: no service declares it now.
      await models.TaxonomyDimensions.create({
        _company: COMPANY_A,
        name: 'locale',
        label: 'Locale',
        isActive: true,
      });
      await addValue('language', { label: 'Français', code: 'fr' });
      const dutchValue = await addValue('language', {
        label: 'Néerlandais',
        code: 'nl',
        canonicalType: 'dutch',
      });
      const french = await models.TaxonomyItems.findOne({
        _company: COMPANY_A,
        type: 'language',
        code: 'fr',
      }).lean();

      const { data, taxonomyItemIds } = await copyLanguageValues({
        mailing: email([french]),
        targetLanguage: 'nl',
        data: { locale: 'company-own', language: 'fr' },
      });

      expect(idsOf(taxonomyItemIds)).toEqual([idOf(dutchValue)]);
      expect(data).toEqual({ locale: 'company-own', language: 'dutch' });
    });

    it('leaves the content alone when the language value does not change', async () => {
      await declare({ name: 'brand', label: 'Marque' });
      const brand = await addValue('brand', { label: 'Marque A' });

      const result = await copyLanguageValues({
        mailing: email([brand]),
        targetLanguage: 'nl',
        data: { locale: 'fr' },
      });

      expect(result.data).toBeUndefined();
      expect(result.locale).toBeUndefined();
    });
  });

  it('never touches the source email', async () => {
    await givenLanguageUnderMarket();
    const source = email([belgium, french]);
    const before = idsOf(source._taxonomyItems);

    await copyLanguageValues({ mailing: source, targetLanguage: 'nl' });

    expect(idsOf(source._taxonomyItems)).toEqual(before);
  });
});
