'use strict';

const { BLOCK_BUILDER_BLOCK } = require('../synthetic-blocks/block-types.js');
const { validateBlockBuilderLength } = require('../synthetic-blocks/validate.js');
const {
  isWritableComposition,
} = require('../../../../../shared/block-builder/composition.js');

/**
 * Why a composition cannot be stored, if it cannot.
 *
 * @param {Object} state
 * @param {string} html what it generates
 * @param {string} serialised
 * @returns {'rows'|'size'|null}
 */
function refusalOf(state, html, serialised) {
  if (!isWritableComposition(state)) return 'rows';
  return validateBlockBuilderLength(html, serialised).valid ? null : 'size';
}

/** The markup and the state together: the block is wrong between the two. */
function writeToBlock(block, html, serialised) {
  block[BLOCK_BUILDER_BLOCK.htmlProperty](html);
  block[BLOCK_BUILDER_BLOCK.stateProperty](serialised);
}

module.exports = { refusalOf, writeToBlock };
