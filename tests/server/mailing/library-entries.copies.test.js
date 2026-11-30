'use strict';

// Every write of an email's content derives its `libraryEntries` from the
// `libraryOrigin` of its composed blocks (ADR 0027): the copies too, a
// translated copy included. The field is indexed, so "which emails use entry
// X" is a query (#1545, #1546). The save has its own file
// (library-entries.save.test.js).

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
  ENTRY_A,
  ENTRY_B,
  composedFrom,
  dataWith,
  sorted,
} = require('./library-entries.fixtures.js');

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

// Turned on by #1566 (an inserted composed block remembers its library entry)
describe.skip('the library entries of an email', () => {
  it('are a field of the email, beside its content, and indexed', () => {
    expect(MailingSchema.path('libraryEntries')).toBeDefined();
    expect(MailingSchema.indexes()).toContainEqual([
      { libraryEntries: 1 },
      expect.anything(),
    ]);
  });

  // A duplicate holds the same blocks, so it lists the same entries: derived
  // again from them, not carried over from what the source listed.
  it('are those of the blocks, through the duplicate method', () => {
    const doc = {
      _id: mongoose.Types.ObjectId(MAILING),
      name: 'Newsletter',
      data: dataWith(composedFrom(ENTRY_A), composedFrom(null)),
      libraryEntries: [ENTRY_B],
      markModified: jest.fn(),
    };

    MailingSchema.methods.duplicate.call(doc, {});

    expect(doc.libraryEntries).toEqual([ENTRY_A]);
  });

  it('are derived again for a copy, whatever the source listed', () => {
    const source = {
      name: 'Newsletter',
      data: dataWith(composedFrom(ENTRY_A)),
      libraryEntries: [ENTRY_B],
    };

    const copy = mailingService.buildMailingCopy(source);

    expect(copy.libraryEntries).toEqual([ENTRY_A]);
  });

  it('are derived from the translated content of a translated copy', async () => {
    const doc = {
      _id: MAILING,
      name: 'Newsletter',
      _workspace: 'w',
      data: dataWith(composedFrom(ENTRY_A)),
      libraryEntries: [ENTRY_A],
    };
    Mailings.findOne.mockResolvedValue({
      ...doc,
      toObject: () => ({ ...doc }),
    });

    await mailingService.duplicateWithTranslatedData({
      mailingId: MAILING,
      user,
      newName: 'Newsletter - EN',
      translatedData: dataWith(
        composedFrom(ENTRY_A, 'Hello'),
        composedFrom(ENTRY_B, 'Goodbye')
      ),
    });

    const [[stored]] = Mailings.create.mock.calls;
    expect(sorted(stored.libraryEntries)).toEqual(sorted([ENTRY_A, ENTRY_B]));
  });
});
