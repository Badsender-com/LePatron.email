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

/** The ids an email lists, in no particular order. */
const sorted = (entries) => [...(entries || [])].sort();

module.exports = { ENTRY_A, ENTRY_B, composedFrom, dataWith, sorted };
