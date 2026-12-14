'use strict';

// `libraryEntries` (ADR 0027) as the email's model holds it: a field beside the
// content, indexed, derived by the model alone, guarded on update queries, and
// shown in no response until #1546 decides who may see where an entry is used.

const MailingSchema = require('../../../packages/server/mailing/mailing.schema.js');
const {
  libraryEntriesOf,
  deriveInUpdate,
} = require('../../../packages/server/mailing/library-entries.js');
const {
  MAILING_LIST_PROJECTION,
} = require('../../../packages/server/constant/mailing-list-projection.js');
const {
  ENTRY_A,
  ENTRY_B,
  composedFrom,
  dataWith,
  sorted,
  mailingModel,
  storedMailing,
} = require('./library-entries.fixtures.js');

// No database: a query fails at the driver, after its middleware has run.
MailingSchema.set('bufferCommands', false);
const run = (q) =>
  q.exec().then(
    () => null,
    (error) => error
  );

describe('the library entries field of an email', () => {
  it('is a field of the email, beside its content, and indexed', () => {
    expect(MailingSchema.path('libraryEntries')).toBeDefined();
    expect(MailingSchema.indexes()).toContainEqual([
      { libraryEntries: 1 },
      expect.anything(),
    ]);
  });

  // Derived, it is no reason to refuse a save: an array set on every save of
  // the content would otherwise bump the version and fail the next save.
  it('never takes part in versioning', () => {
    expect(MailingSchema.options.skipVersioning).toEqual({
      libraryEntries: true,
    });
  });

  it('is not derived again when the content does not change', async () => {
    const mailing = storedMailing(dataWith(composedFrom(ENTRY_A)), {
      libraryEntries: [ENTRY_B],
    });

    mailing.name = 'Renamed';
    await mailing.validate();

    expect(sorted(mailing.libraryEntries)).toEqual([ENTRY_B]);
  });

  it('is derived for a new email', async () => {
    const mailing = new (mailingModel())({
      name: 'Newsletter',
      _wireframe: '507f1f77bcf86cd799439002',
      data: dataWith(composedFrom(ENTRY_B)),
    });

    await mailing.validate();

    expect(sorted(mailing.libraryEntries)).toEqual([ENTRY_B]);
  });
});

describe('the library entries of a content', () => {
  // `ObjectId.isValid` would accept any string of 12 characters.
  it('keep only the origins that are an id', () => {
    const data = dataWith(
      composedFrom('abcdefghijkl'),
      composedFrom(42),
      composedFrom(''),
      composedFrom(ENTRY_A.toUpperCase())
    );

    expect(libraryEntriesOf(data)).toEqual([ENTRY_A.toUpperCase()]);
  });

  it('are none for a content without blocks', () => {
    expect(libraryEntriesOf(undefined)).toEqual([]);
    expect(libraryEntriesOf({})).toEqual([]);
  });
});

describe('an update query that sets the content of an email', () => {
  const query = (update) => mailingModel().updateOne({}, update);

  it.each(['update', 'updateOne', 'updateMany', 'findOneAndUpdate'])(
    'is guarded on %s',
    async (name) => {
      const q = mailingModel()[name]({}, { $set: { 'data.x': 1 } });

      expect((await run(q)).message).toMatch(/cannot set "data\.x"/);
    }
  );

  it.each(['replaceOne', 'findOneAndReplace'])(
    'is derived on %s',
    async (name) => {
      const q = mailingModel()[name](
        {},
        { data: dataWith(composedFrom(ENTRY_A)) }
      );

      await run(q);

      expect(sorted(q.getUpdate().libraryEntries)).toEqual([ENTRY_A]);
    }
  );

  it('sets the entries beside the content it sets', () => {
    const q = query({
      $set: { data: dataWith(composedFrom(ENTRY_A), composedFrom(null)) },
    });

    deriveInUpdate.call(q);

    const { $set } = q.getUpdate();
    expect(sorted($set.libraryEntries)).toEqual([ENTRY_A]);
    expect($set.data.mainBlocks.blocks[1]).not.toHaveProperty('libraryOrigin');
  });

  it('sets them for a content set without an operator', () => {
    const q = query({ data: dataWith(composedFrom(ENTRY_B)) });

    deriveInUpdate.call(q);

    expect(sorted(q.getUpdate().libraryEntries)).toEqual([ENTRY_B]);
  });

  it('empties them when the content is unset', () => {
    const q = query({ $unset: { data: '' } });

    deriveInUpdate.call(q);

    expect(q.getUpdate().$set.libraryEntries).toEqual([]);
  });

  it('leaves an update that does not touch the content alone', () => {
    const q = query({ $set: { name: 'Renamed' } });

    deriveInUpdate.call(q);

    expect(q.getUpdate()).toEqual({ $set: { name: 'Renamed' } });
  });

  // The entries could not be derived from a part of the content.
  it('throws on a path inside the content', () => {
    const q = query({ $set: { 'data.mainBlocks': { blocks: [] } } });

    expect(() => deriveInUpdate.call(q)).toThrow(/data\.mainBlocks/);
  });

  it('throws on an operator it cannot follow', () => {
    const q = query({ $rename: { data: 'content' } });

    expect(() => deriveInUpdate.call(q)).toThrow(/\$rename/);
  });
});

describe('the library entries, in responses', () => {
  it('are left out of every list', () => {
    expect(MAILING_LIST_PROJECTION).toHaveProperty('libraryEntries', 0);
    expect(MailingSchema.path('libraryEntries').options.select).toBe(false);
  });

  it('are left out of the paginated list', async () => {
    const model = {
      paginate: jest.fn().mockResolvedValue({ docs: [] }),
      find: () => ({ lean: () => Promise.resolve([]) }),
    };

    await MailingSchema.statics.findForApiWithPagination.call(model, {});

    const [, { projection }] = model.paginate.mock.calls[0];
    expect(projection).not.toHaveProperty('libraryEntries');
  });

  it('are left out of a single email', async () => {
    const mailing = storedMailing(dataWith());
    mailing.data = dataWith(composedFrom(ENTRY_A));
    mailing.markModified('data');
    await mailing.validate();

    expect(sorted(mailing.libraryEntries)).toEqual([ENTRY_A]);
    expect(mailing.toJSON()).not.toHaveProperty('libraryEntries');
  });
});
