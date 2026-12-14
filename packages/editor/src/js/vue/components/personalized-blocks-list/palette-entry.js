'use strict';

const {
  BLOCK_BUILDER_BLOCK,
} = require('../../../ext/synthetic-blocks/block-types.js');
const {
  refreshForInsertion,
} = require('../../../../../../shared/block-builder/refresh.js');
const { toPaletteBlock } = require('./palette-block.js');

// What a saved block becomes in the palette, from the entry the library
// returns. A click or a drag inserts this object as it is (viewmodel.js
// addBlock), so this is where insertion is decided.

const { htmlProperty, stateProperty, originProperty } = BLOCK_BUILDER_BLOCK;

/**
 * The pair refreshed, or as stored when the refresh fails. The list maps every
 * entry through here, and one entry the refresh cannot handle must not empty
 * the whole library: offered as stored, it is judged by the server at the
 * save, as before the refresh existed.
 *
 * @param {{builderState: string, builderHtml: string}} pair
 * @returns {{builderState: string, builderHtml: string}}
 */
function refreshedOrAsStored(pair) {
  try {
    return refreshForInsertion(pair);
  } catch (error) {
    return pair;
  }
}

/**
 * @param {Object} item an entry of `GET /personalized-blocks`
 * @returns {Object} the block to insert, with what the palette shows about
 *   the entry under `blockInformation` (palette-block.js)
 */
function paletteEntryOf(item) {
  const entry = toPaletteBlock(item);
  if (entry.type !== BLOCK_BUILDER_BLOCK.type) return entry;

  // A composed block is rendered by the current generator as soon as the list
  // offers it, so what the canvas shows once it is dropped is what the save
  // stores (ADR 0027).
  const refreshed = refreshedOrAsStored({
    builderState: entry[stateProperty],
    builderHtml: entry[htmlProperty],
  });
  entry[stateProperty] = refreshed.builderState;
  entry[htmlProperty] = refreshed.builderHtml;
  // The entry it comes from, kept on the block itself (ADR 0027). Stored and
  // never shown: shown before synchronisation exists, it would read as a live
  // link. An entry without an id leaves no origin rather than a false one.
  entry[originProperty] = item._id ? String(item._id) : null;
  return entry;
}

module.exports = { paletteEntryOf };
