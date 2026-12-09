'use strict';

const { BLOCK_BUILDER_BLOCK } = require('../../shared/synthetic-blocks.js');
const { composedBlocksOf } = require('./synthetic-block-guard.js');

// The library entries an email's composed blocks were inserted from
// (ADR 0027): `libraryEntries`, a top-level field of the email, derived from
// the library origin of its composed blocks, so that "which emails use entry
// X" is an indexed query for synchronised blocks (#1545) and usage statistics
// (#1546). The block's origin is the source of truth; the field is only ever
// derived from it, here, by the model, so that every write path gets it.

const { originProperty } = BLOCK_BUILDER_BLOCK;

// Not `ObjectId.isValid`, which accepts any 12-character string: an origin
// that is not an entry's id names nothing and is left out of the list.
const ENTRY_ID = /^[0-9a-f]{24}$/i;

/**
 * The ids of the library entries the composed blocks of `data` were inserted
 * from, each once, in document order. An origin that is not an id is left out;
 * the block itself is not rewritten for it.
 *
 * @param {Object} data mailing.data
 * @returns {string[]}
 */
function libraryEntriesOf(data) {
  const origins = composedBlocksOf(data)
    .map((block) => block[originProperty])
    .filter((origin) => typeof origin === 'string' && ENTRY_ID.test(origin));
  return [...new Set(origins)];
}

/**
 * Removes an empty library origin from the composed blocks of `data`, in
 * place. Mosaico's checkModel adds the declared origin, empty, to every
 * composed block an email opens with: stored as is, every composed block
 * would carry it, and code that does not declare it (a rollback) would open
 * them all as obsolete. Only blocks really inserted from the library keep it.
 *
 * @param {Object} data mailing.data
 */
function dropEmptyOrigins(data) {
  composedBlocksOf(data).forEach((block) => {
    if (!Object.prototype.hasOwnProperty.call(block, originProperty)) return;
    const origin = block[originProperty];
    if (origin === null || origin === undefined || origin === '') {
      delete block[originProperty];
    }
  });
}

/**
 * The derivation a write of `data` brings: the content without its empty
 * origins, and the entries it lists.
 *
 * @param {Object} data mailing.data, changed in place
 * @returns {string[]} its library entries
 */
function deriveFrom(data) {
  dropEmptyOrigins(data);
  return libraryEntriesOf(data);
}

// The update operators that replace `data` as a whole, and so can carry the
// derived field beside it. `$unset` empties it.
const SETTING_OPERATORS = ['$set', '$setOnInsert'];

const isNestedDataPath = (path) => path.startsWith('data.');

/**
 * Throws when an update reaches into `data` by a dotted path, or changes it
 * with an operator the derivation cannot follow: what the email then lists
 * could not be derived from the content without reading it back.
 *
 * @param {string} operator the update operator, or '' for a top-level path
 * @param {string} path
 */
function assertDerivable(operator, path) {
  if (isNestedDataPath(path)) {
    throw new Error(
      `An update of an email cannot set "${path}": its library entries are derived from the whole of "data" (ADR 0027). Load the email and save it instead.`
    );
  }
  if (path === 'data' && operator && operator !== '$unset') {
    if (!SETTING_OPERATORS.includes(operator)) {
      throw new Error(
        `An update of an email cannot change "data" with ${operator}: its library entries are derived from the whole of "data" (ADR 0027).`
      );
    }
  }
}

/**
 * Sets `libraryEntries` beside `data` in an update or a replacement, wherever
 * it sets `data`. Query middleware: `this` is the query.
 */
function deriveInUpdate() {
  const update = this.getUpdate();
  if (!update || typeof update !== 'object') return;

  Object.keys(update).forEach((key) => {
    if (!key.startsWith('$')) {
      assertDerivable('', key);
      if (key === 'data') update.libraryEntries = deriveFrom(update.data);
      return;
    }
    const fields = update[key];
    if (!fields || typeof fields !== 'object') return;
    Object.keys(fields).forEach((path) => {
      assertDerivable(key, path);
      if (path !== 'data') return;
      if (key === '$unset') {
        update.$set = { ...(update.$set || {}), libraryEntries: [] };
      } else {
        fields.libraryEntries = deriveFrom(fields.data);
      }
    });
  });
}

// Every query that can write an email. `update` is Mongoose 5's legacy one.
const UPDATE_QUERIES = [
  'update',
  'updateOne',
  'updateMany',
  'findOneAndUpdate',
  'replaceOne',
  'findOneAndReplace',
];

/**
 * The derivation, wired to the mailing schema: on the document, whenever its
 * content is new or changed — the editor's save, a duplication, a copy, a
 * translated copy — and on every update query that sets the content.
 *
 * @param {Schema} schema the mailing schema
 */
function deriveLibraryEntries(schema) {
  // `validate` runs before every save, of a new document and of a stored one,
  // and alone through `doc.validate()`.
  schema.pre('validate', function deriveOnDocument() {
    if (!this.isNew && !this.isModified('data')) return;
    this.libraryEntries = deriveFrom(this.data);
  });
  UPDATE_QUERIES.forEach((query) => {
    schema.pre(query, { query: true, document: false }, deriveInUpdate);
  });
}

module.exports = {
  libraryEntriesOf,
  dropEmptyOrigins,
  deriveInUpdate,
  deriveLibraryEntries,
};
