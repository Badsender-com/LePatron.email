'use strict';

// Every write of an email's content derives its `libraryEntries` from the
// `libraryOrigin` of its composed blocks (ADR 0027): the copies too, a
// translated copy included. The model derives it, so each copy is checked on a
// real email document, validated as a save would before writing. The save has
// its own file (library-entries.save.test.js), the field and the update guard
// theirs (library-entries.model.test.js).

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

const {
  Mailings,
  Galleries,
} = require('../../../packages/server/common/models.common.js');
const workspaceService = require('../../../packages/server/workspace/workspace.service.js');
const mailingService = require('../../../packages/server/mailing/mailing.service.js');
const {
  ENTRY_A,
  ENTRY_B,
  MAILING_ID,
  composedFrom,
  dataWith,
  sorted,
  mailingModel,
  storedMailing,
} = require('./library-entries.fixtures.js');

const WORKSPACE = '507f1f77bcf86cd799439051';
const user = {
  id: 'user-1',
  _id: '507f1f77bcf86cd799439061',
  name: 'Reader',
  group: { id: 'g' },
};

// What `Mailings.create` runs before writing: the document, validated.
const created = async (copy) => {
  const doc = new (mailingModel())(copy);
  await doc.validate();
  return doc;
};

beforeEach(() => {
  jest.resetAllMocks();
  Mailings.create.mockImplementation(created);
  Galleries.findOne.mockResolvedValue(null);
  workspaceService.getWorkspace.mockResolvedValue({ _id: WORKSPACE });
});

describe('the library entries of an email', () => {
  // A duplicate holds the same blocks, so it lists the same entries: derived
  // again from them, not carried over from what the source listed.
  it('are those of the blocks, through the duplicate method', async () => {
    const doc = storedMailing(
      dataWith(composedFrom(ENTRY_A), composedFrom(null)),
      { libraryEntries: [ENTRY_B] }
    );

    doc.duplicate(user);
    await doc.validate();

    expect(sorted(doc.libraryEntries)).toEqual([ENTRY_A]);
    expect(doc.data.mainBlocks.blocks[1]).not.toHaveProperty('libraryOrigin');
  });

  it('are derived again for a copy, whatever the source listed', async () => {
    const source = storedMailing(dataWith(composedFrom(ENTRY_A)), {
      libraryEntries: [ENTRY_B],
    }).toObject();

    const copy = await created(mailingService.buildMailingCopy(source));

    expect(sorted(copy.libraryEntries)).toEqual([ENTRY_A]);
  });

  it('are derived from the translated content of a translated copy', async () => {
    Mailings.findOne.mockResolvedValue(
      storedMailing(dataWith(composedFrom(ENTRY_A)), {
        _workspace: WORKSPACE,
        libraryEntries: [ENTRY_A],
      })
    );

    const copy = await mailingService.duplicateWithTranslatedData({
      mailingId: MAILING_ID,
      user,
      newName: 'Newsletter - EN',
      translatedData: dataWith(
        composedFrom(ENTRY_A, 'Hello'),
        composedFrom(ENTRY_B, 'Goodbye')
      ),
    });

    expect(Mailings.create).toHaveBeenCalled();
    expect(sorted(copy.libraryEntries)).toEqual(sorted([ENTRY_A, ENTRY_B]));
  });
});
