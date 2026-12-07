'use strict';

// Duplicate + translate hands the copy the language value of the target, and
// tells the user when it could not (epic #1501, ADR-0023). Which value it is
// belongs to tests/server/translation/translation-locale.test.js; this file
// checks that the job carries it to the copy and to the warnings.

jest.mock('../../../packages/server/translation/translation-locale.js', () => ({
  ...jest.requireActual(
    '../../../packages/server/translation/translation-locale.js'
  ),
  copyLanguageValues: jest.fn(),
}));

const {
  mailingService,
  Templates,
  givenProvider,
  resetMocks,
  duplicateAndTranslate,
} = require('./duplicate-translate.harness.js');
const {
  copyLanguageValues,
} = require('../../../packages/server/translation/translation-locale.js');

const SOURCE = {
  _company: 'group',
  _wireframe: 'template',
  _taxonomyItems: ['belgium', 'french'],
  name: 'Source',
  data: { mainBlocks: { blocks: [{ type: 'titleBlock', text: 'Bienvenue' }] } },
  headCss: '',
  previewHtml: '',
};

// The source as duplicateWithTranslatedData reloads it, when the copy is made.
let current;

beforeEach(() => {
  resetMocks();
  current = SOURCE;
  mailingService.findOneForUser.mockResolvedValue(SOURCE);
  mailingService.duplicateWithTranslatedData.mockImplementation(
    async ({ languageValuesOf, translatedData }) => {
      const { taxonomyItemIds, data } = await languageValuesOf(
        current,
        translatedData
      );
      return { _id: 'copy', name: 'Source - EN', taxonomyItemIds, data };
    }
  );
  Templates.findById.mockResolvedValue({
    markup: '',
    blockBuilderEnabled: false,
  });
  givenProvider((value) => value);
});

describe('duplicate + translate: the language value of the copy', () => {
  it('gives the copy the values the target calls for', async () => {
    copyLanguageValues.mockResolvedValue({
      taxonomyItemIds: ['belgium', 'english'],
      warning: null,
    });

    const { result } = await duplicateAndTranslate();

    expect(copyLanguageValues).toHaveBeenCalledWith({
      mailing: SOURCE,
      targetLanguage: 'en',
      data: expect.any(Object),
    });
    await expect(
      mailingService.duplicateWithTranslatedData.mock.results[0].value
    ).resolves.toMatchObject({ taxonomyItemIds: ['belgium', 'english'] });
    expect(result.warningKeys).not.toContain(
      'translation.warnings.languageValueNotFound'
    );
  });

  it('asks the user to choose the language when none matched', async () => {
    copyLanguageValues.mockResolvedValue({
      taxonomyItemIds: ['belgium'],
      warning: 'TRANSLATION_LANGUAGE_VALUE_NOT_FOUND',
    });

    const { result } = await duplicateAndTranslate();

    expect(result.warningKeys).toContain(
      'translation.warnings.languageValueNotFound'
    );
  });

  it('reads the values of the source as it is when the copy is made', async () => {
    // The market changed while the job translated.
    current = { ...SOURCE, _taxonomyItems: ['canada', 'french'] };
    copyLanguageValues.mockResolvedValue({
      taxonomyItemIds: ['canada', 'english'],
      warning: null,
    });

    await duplicateAndTranslate();

    expect(copyLanguageValues).toHaveBeenCalledWith({
      mailing: current,
      targetLanguage: 'en',
      data: expect.any(Object),
    });
  });

  it('keeps the values of the source and says so when reading the language value fails', async () => {
    copyLanguageValues.mockRejectedValue(new Error('database unavailable'));

    const { result } = await duplicateAndTranslate();

    await expect(
      mailingService.duplicateWithTranslatedData.mock.results[0].value
    ).resolves.toMatchObject({ taxonomyItemIds: undefined });
    expect(result.warningKeys).toContain(
      'translation.warnings.languageValueFailed'
    );
  });

  describe("the copy's preview says its language", () => {
    beforeEach(() => {
      current = {
        ...SOURCE,
        previewHtml:
          '<html lang="fr" dir="ltr"><body><p>Bienvenue</p></body></html>',
      };
      mailingService.findOneForUser.mockResolvedValue(current);
    });

    it('takes the locale of the copy', async () => {
      copyLanguageValues.mockResolvedValue({
        taxonomyItemIds: ['belgium', 'english'],
        warning: null,
        locale: 'en-BE',
      });

      const { preview } = await duplicateAndTranslate();

      expect(preview).toMatch(/<html lang="en-BE" [^>]*>/);
      expect(preview.match(/lang=/g)).toHaveLength(1);
    });

    it('keeps its lang when the copy has no locale', async () => {
      copyLanguageValues.mockResolvedValue({
        taxonomyItemIds: ['belgium'],
        warning: 'TRANSLATION_LANGUAGE_VALUE_NOT_FOUND',
        locale: null,
      });

      const { preview } = await duplicateAndTranslate();

      // The sanitizer writes the attributes in its own order.
      expect(preview).toMatch(/<html [^>]*lang="fr"/);
      expect(preview.match(/lang=/g)).toHaveLength(1);
    });
  });
});
