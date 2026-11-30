'use strict';

// Emails whose composed blocks came from the block library (ADR 0027): each
// such block names its entry in `libraryOrigin`, and the email lists those
// entries in `libraryEntries`, derived by the server from its content.

const {
  generate,
  emptyState,
} = require('../../../packages/shared/block-builder/generate.js');
const {
  serialiseState,
} = require('../../../packages/shared/block-builder/state.js');
const {
  singleColumnRows,
} = require('../../../packages/shared/block-builder/composition.js');
const { builderBlock, dataWith } = require('./synthetic-blocks.fixtures.js');
const mongoose = require('mongoose');
const MailingSchema = require('../../../packages/server/mailing/mailing.schema.js');

const ENTRY_A = '6af8d97d5a86a79f311eaf47';
const ENTRY_B = '6af8d97d5a86a79f311eaf48';

/** A composed block, inserted from `origin`, or composed in place when null. */
const composedFrom = (origin, content = 'Bonjour') => {
  const state = {
    ...emptyState(),
    rows: singleColumnRows([{ id: 'el-1', type: 'text', content }]),
  };
  return {
    ...builderBlock(generate(state), serialiseState(state)),
    libraryOrigin: origin,
  };
};

/** The ids an email lists, as strings, in no particular order. */
const sorted = (entries) => [...(entries || [])].map(String).sort();

const MAILING_ID = '507f1f77bcf86cd799439001';
const TEMPLATE_ID = '507f1f77bcf86cd799439002';

// The real model, on a connection that never opens: validating a document runs
// the derivation (library-entries.js) without a database.
let Model = null;
const mailingModel = () => {
  Model = Model || mongoose.model('LibraryEntriesMailing', MailingSchema);
  return Model;
};

/**
 * A stored email, as a query returns it: a real document whose `save` runs
 * what a save runs before writing, its validation and the derivation.
 */
function storedMailing(data, fields = {}) {
  const doc = mailingModel().hydrate({
    _id: MAILING_ID,
    _wireframe: TEMPLATE_ID,
    name: 'Newsletter',
    tags: [],
    espIds: [],
    headCss: '',
    data,
    ...fields,
  });
  doc.save = jest.fn(() => doc.validate().then(() => doc));
  return doc;
}

module.exports = {
  ENTRY_A,
  ENTRY_B,
  MAILING_ID,
  TEMPLATE_ID,
  composedFrom,
  dataWith,
  sorted,
  mailingModel,
  storedMailing,
};
