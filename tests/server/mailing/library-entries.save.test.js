'use strict';

// The email lists the library entries its composed blocks came from
// (ADR 0027), in `libraryEntries`, so that "which emails use entry X" is an
// indexed query for synchronised blocks (#1545) and usage statistics (#1546).
// The block's `libraryOrigin` stays the source of truth: the model derives the
// list from the content it stores, at every save, and never takes it from the
// request. Run through the editor's save route, on a real email document.

const {
  mockFlags,
  save,
  resetMocks,
  user,
} = require('./update-mosaico.harness.js');
const {
  Mailings,
} = require('../../../packages/server/common/models.common.js');
const {
  ENTRY_A,
  ENTRY_B,
  composedFrom,
  dataWith,
  sorted,
  storedMailing,
} = require('./library-entries.fixtures.js');

const author = { ...user, role: 'regular_user' };

const mockStored = (data, fields) => {
  const mailing = storedMailing(data, fields);
  Mailings.findOne.mockResolvedValue(mailing);
  return mailing;
};

beforeEach(() => {
  resetMocks();
  mockFlags({ blockBuilderEnabled: true });
});

describe('PUT /mailings/:mailingId/mosaico — the library entries of an email', () => {
  it('lists the entry once a block inserted from it is saved', async () => {
    const mailing = mockStored(dataWith());

    expect(
      await save({ data: dataWith(composedFrom(ENTRY_A)) }, author)
    ).toBeNull();

    expect(sorted(mailing.libraryEntries)).toEqual([ENTRY_A]);
    expect(mailing.save).toHaveBeenCalled();
  });

  it('lists each entry once, however many blocks came from it', async () => {
    const mailing = mockStored(dataWith());
    const data = dataWith(
      composedFrom(ENTRY_A),
      composedFrom(ENTRY_B),
      composedFrom(ENTRY_A, 'Au revoir')
    );

    await save({ data }, author);

    expect(sorted(mailing.libraryEntries)).toEqual(sorted([ENTRY_A, ENTRY_B]));
  });

  it('reads every container, not only mainBlocks', async () => {
    const mailing = mockStored({});
    const data = {
      mainBlocks: { blocks: [] },
      footerBlocks: { blocks: [composedFrom(ENTRY_B)] },
    };

    await save({ data }, author);

    expect(sorted(mailing.libraryEntries)).toEqual([ENTRY_B]);
  });

  it('drops the entry when the block inserted from it is deleted and saved', async () => {
    const mailing = mockStored(dataWith(composedFrom(ENTRY_A)), {
      libraryEntries: [ENTRY_A],
    });

    await save({ data: dataWith({ type: 'textBlock' }) }, author);

    expect(sorted(mailing.libraryEntries)).toEqual([]);
  });

  it('adds nothing for a block composed in place', async () => {
    const mailing = mockStored(dataWith());

    await save({ data: dataWith(composedFrom(null)) }, author);

    expect(sorted(mailing.libraryEntries)).toEqual([]);
  });

  // A saved template block carries the palette's `blockInformation`, not an
  // origin: only composed blocks remember their entry.
  it('adds nothing for a saved template block', async () => {
    const mailing = mockStored(dataWith());
    const data = dataWith({
      type: 'footerBlock',
      blockInformation: { _id: ENTRY_B, name: 'Footer', category: 'Legal' },
    });

    await save({ data }, author);

    expect(sorted(mailing.libraryEntries)).toEqual([]);
  });

  it('is derived from the content, never taken from the request', async () => {
    const mailing = mockStored(dataWith());

    await save(
      { data: dataWith(composedFrom(ENTRY_A)), libraryEntries: [ENTRY_B] },
      author
    );

    expect(sorted(mailing.libraryEntries)).toEqual([ENTRY_A]);
  });

  // An origin that is not an entry's id names nothing: left out of the list,
  // and left as it is in the block, which the server does not rewrite for it.
  it('leaves out an origin that is not an id, and keeps it in the block', async () => {
    const mailing = mockStored(dataWith());
    const notAnId = 'abcdefghijkl';

    await save({ data: dataWith(composedFrom(notAnId)) }, author);

    expect(sorted(mailing.libraryEntries)).toEqual([]);
    expect(mailing.data.mainBlocks.blocks[0].libraryOrigin).toBe(notAnId);
  });

  // The editor's model check adds the declared origin, empty, to every
  // composed block it opens. Stored, it would sit in every composed block,
  // and code that does not declare it would open them all as obsolete.
  it('stores no empty origin, and keeps a real one', async () => {
    const mailing = mockStored(dataWith());

    await save(
      { data: dataWith(composedFrom(null), composedFrom(ENTRY_A)) },
      author
    );

    const [composedInPlace, inserted] = mailing.data.mainBlocks.blocks;
    expect(composedInPlace).not.toHaveProperty('libraryOrigin');
    expect(inserted.libraryOrigin).toBe(ENTRY_A);
  });

  // The field sits beside the content: neither the content the editor reloads
  // nor the HTML the export sends carries anything of it.
  it('stays out of the content and of the export', async () => {
    const mailing = mockStored(dataWith());
    const htmlToExport = '<html><body><p>Bonjour</p></body></html>';

    await save({ data: dataWith(composedFrom(ENTRY_A)), htmlToExport }, author);

    expect(mailing.data).not.toHaveProperty('libraryEntries');
    expect(mailing.previewHtml).toBe(htmlToExport);
    expect(mailing.previewHtml).not.toContain(ENTRY_A);
  });
});
