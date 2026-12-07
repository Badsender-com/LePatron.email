'use strict';

// Every copy of a mailing — duplicate, copy, duplicate + translate — stores,
// for each block inserted from a saved block, the fields of
// shared/block-information.js only.

jest.mock('../../../packages/server/common/models.common.js', () => ({
  Mailings: { findOne: jest.fn(), create: jest.fn() },
  Galleries: { findOne: jest.fn() },
  Workspaces: {},
  Folders: {},
  Groups: {},
  Templates: {},
  TaxonomyItems: {},
  Users: {},
}));
jest.mock('../../../packages/server/workspace/workspace.service.js', () => ({
  getWorkspace: jest.fn(),
  doesUserHaveReadAccess: jest.fn(),
  doesUserHaveWriteAccess: jest.fn(),
}));
jest.mock('../../../packages/server/folder/folder.service.js', () => ({
  hasAccess: jest.fn(),
}));
jest.mock('../../../packages/server/common/file-manage.service.js', () => ({
  copyImages: jest.fn(),
}));
jest.mock('../../../packages/server/utils/logger.js', () => ({
  log: jest.fn(),
  warn: jest.fn(),
  error: jest.fn(),
}));

const mongoose = require('mongoose');
const {
  Mailings,
  Galleries,
} = require('../../../packages/server/common/models.common.js');
const workspaceService = require('../../../packages/server/workspace/workspace.service.js');
const MailingSchema = require('../../../packages/server/mailing/mailing.schema.js');
const mailingService = require('../../../packages/server/mailing/mailing.service.js');
const {
  KEPT_INFORMATION,
  dataWithSavedBlocks,
  informationOf,
} = require('./block-information.fixtures.js');

const MAILING = '507f1f77bcf86cd799439041';
const user = {
  id: 'user-1',
  _id: 'user-1',
  name: 'Reader',
  group: { id: 'g' },
};

beforeEach(() => {
  jest.resetAllMocks();
  Mailings.create.mockImplementation(async (copy) => ({
    ...copy,
    _id: 'copy',
  }));
  Galleries.findOne.mockResolvedValue(null);
  workspaceService.getWorkspace.mockResolvedValue({ _id: 'w', group: 'g' });
});

describe('the copy of a mailing — the saved block of a block', () => {
  it('keeps the kept fields only, through the duplicate method', () => {
    const doc = {
      _id: mongoose.Types.ObjectId(MAILING),
      name: 'Newsletter',
      data: dataWithSavedBlocks(),
      markModified: jest.fn(),
    };

    MailingSchema.methods.duplicate.call(doc, {});

    expect(informationOf(doc.data)).toEqual([undefined, KEPT_INFORMATION]);
  });

  it('keeps the kept fields only, through buildMailingCopy', () => {
    const source = { name: 'Newsletter', data: dataWithSavedBlocks() };

    const copy = mailingService.buildMailingCopy(source);

    expect(informationOf(copy.data)).toEqual([undefined, KEPT_INFORMATION]);
    // The source is read, never changed.
    expect(source.data).toEqual(dataWithSavedBlocks());
  });

  it('keeps the kept fields only, in the translated content of the copy', async () => {
    const doc = { _id: MAILING, name: 'Newsletter', _workspace: 'w' };
    Mailings.findOne.mockResolvedValue({
      ...doc,
      toObject: () => ({ ...doc }),
    });

    await mailingService.duplicateWithTranslatedData({
      mailingId: MAILING,
      user,
      newName: 'Newsletter - EN',
      translatedData: dataWithSavedBlocks(),
    });

    const [[stored]] = Mailings.create.mock.calls;
    expect(informationOf(stored.data)).toEqual([undefined, KEPT_INFORMATION]);
  });
});

// The company dimension values of a translated copy (ADR-0023): those the job
// computes for the target language from the source as it is when the copy is
// made, and no empty list when none is left (mailing.schema.js).
describe('the translated copy of a mailing — its company dimension values', () => {
  const givenSource = (values) => {
    const doc = {
      _id: MAILING,
      name: 'Newsletter',
      _workspace: 'w',
      _taxonomyItems: values,
    };
    Mailings.findOne.mockResolvedValue({
      ...doc,
      toObject: () => ({ ...doc }),
    });
  };
  const translate = async (languageValuesOf) => {
    await mailingService.duplicateWithTranslatedData({
      mailingId: MAILING,
      user,
      newName: 'Newsletter - EN',
      languageValuesOf,
    });

    const [[stored]] = Mailings.create.mock.calls;
    return stored;
  };

  beforeEach(() => givenSource(['belgium', 'french']));

  it('carries the values computed for the target language', async () => {
    const stored = await translate(async () => ({
      taxonomyItemIds: ['belgium', 'english'],
    }));

    expect(stored._taxonomyItems).toEqual(['belgium', 'english']);
  });

  it('computes them from the source as it is when the copy is made', async () => {
    // The market changed while the job translated.
    givenSource(['canada', 'french']);
    const languageValuesOf = jest.fn(async (source) => ({
      taxonomyItemIds: [source._taxonomyItems[0], 'english'],
    }));

    const stored = await translate(languageValuesOf);

    expect(languageValuesOf.mock.calls[0][0]._taxonomyItems).toEqual([
      'canada',
      'french',
    ]);
    expect(stored._taxonomyItems).toEqual(['canada', 'english']);
  });

  it('stores no empty list when no value is left', async () => {
    const stored = await translate(async () => ({ taxonomyItemIds: [] }));

    expect(stored._taxonomyItems).toBeUndefined();
  });

  it("keeps the source's values when the job computed none", async () => {
    expect((await translate(async () => ({})))._taxonomyItems).toEqual([
      'belgium',
      'french',
    ]);
    Mailings.create.mockClear();
    expect((await translate(undefined))._taxonomyItems).toEqual([
      'belgium',
      'french',
    ]);
  });

  it('stores the content the job rewrote for its language', async () => {
    const languageValuesOf = jest.fn(async (_source, data) => ({
      taxonomyItemIds: ['belgium', 'english'],
      data: { ...data, locale: 'en-BE' },
    }));

    await mailingService.duplicateWithTranslatedData({
      mailingId: MAILING,
      user,
      newName: 'Newsletter - EN',
      translatedData: { locale: 'fr-BE', title: 'Welcome' },
      languageValuesOf,
    });

    const [[stored]] = Mailings.create.mock.calls;
    expect(languageValuesOf.mock.calls[0][1]).toEqual({
      locale: 'fr-BE',
      title: 'Welcome',
    });
    expect(stored.data).toEqual({ locale: 'en-BE', title: 'Welcome' });
  });
});
