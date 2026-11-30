'use strict';

// The email lists the library entries its composed blocks came from
// (ADR 0027), in `libraryEntries`, so that "which emails use entry X" is an
// indexed query for synchronised blocks (#1545) and usage statistics (#1546).
// The block's `libraryOrigin` stays the source of truth: the server derives the
// list from the content it stores, at every save, and never takes it from the
// request.

const {
  user,
  mockMailing,
  mockFlags,
  save,
  resetMocks,
} = require('./update-mosaico.harness.js');
const {
  ENTRY_A,
  ENTRY_B,
  composedFrom,
  dataWith,
  sorted,
} = require('./library-entries.fixtures.js');

const author = { ...user, role: 'regular_user' };

beforeEach(() => {
  resetMocks();
  mockFlags({ blockBuilderEnabled: true });
});

// Turned on by #1566 (an inserted composed block remembers its library entry)
describe.skip('PUT /mailings/:mailingId/mosaico — the library entries of an email', () => {
  it('lists the entry once a block inserted from it is saved', async () => {
    const mailing = mockMailing(dataWith());

    expect(
      await save({ data: dataWith(composedFrom(ENTRY_A)) }, author)
    ).toBeNull();

    expect(mailing.libraryEntries).toEqual([ENTRY_A]);
    expect(mailing.save).toHaveBeenCalled();
  });

  it('lists each entry once, however many blocks came from it', async () => {
    const mailing = mockMailing(dataWith());
    const data = dataWith(
      composedFrom(ENTRY_A),
      composedFrom(ENTRY_B),
      composedFrom(ENTRY_A, 'Au revoir')
    );

    await save({ data }, author);

    expect(sorted(mailing.libraryEntries)).toEqual(sorted([ENTRY_A, ENTRY_B]));
  });

  it('reads every container, not only mainBlocks', async () => {
    const mailing = mockMailing({});
    const data = {
      mainBlocks: { blocks: [] },
      footerBlocks: { blocks: [composedFrom(ENTRY_B)] },
    };

    await save({ data }, author);

    expect(mailing.libraryEntries).toEqual([ENTRY_B]);
  });

  it('drops the entry when the block inserted from it is deleted and saved', async () => {
    const block = composedFrom(ENTRY_A);
    const mailing = mockMailing(dataWith({ ...block }));
    mailing.libraryEntries = [ENTRY_A];

    await save({ data: dataWith({ type: 'textBlock' }) }, author);

    expect(mailing.libraryEntries).toEqual([]);
  });

  it('adds nothing for a block composed in place', async () => {
    const mailing = mockMailing(dataWith());

    await save({ data: dataWith(composedFrom(null)) }, author);

    expect(mailing.libraryEntries).toEqual([]);
  });

  // A saved template block carries the palette's `blockInformation`, not an
  // origin: only composed blocks remember their entry.
  it('adds nothing for a saved template block', async () => {
    const mailing = mockMailing(dataWith());
    const data = dataWith({
      type: 'footerBlock',
      blockInformation: { _id: ENTRY_B, name: 'Footer', category: 'Legal' },
    });

    await save({ data }, author);

    expect(mailing.libraryEntries).toEqual([]);
  });

  it('is derived from the content, never taken from the request', async () => {
    const mailing = mockMailing(dataWith());

    await save(
      { data: dataWith(composedFrom(ENTRY_A)), libraryEntries: [ENTRY_B] },
      author
    );

    expect(mailing.libraryEntries).toEqual([ENTRY_A]);
  });

  // The field sits beside the content: neither the content the editor reloads
  // nor the HTML the export sends carries anything of it.
  it('stays out of the content and of the export', async () => {
    const mailing = mockMailing(dataWith());
    const htmlToExport = '<html><body><p>Bonjour</p></body></html>';

    await save({ data: dataWith(composedFrom(ENTRY_A)), htmlToExport }, author);

    expect(mailing.data).not.toHaveProperty('libraryEntries');
    expect(mailing.previewHtml).toBe(htmlToExport);
  });
});
