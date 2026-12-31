'use strict';

/**
 * The ids Mosaico gives the elements of the canvas (converter/parser.js): a
 * block's container is `ko_<type>_<n>`, and each editable text of the block is
 * `<blockId>_<path>`, the first dot of its path turned into an underscore.
 */

// A type may hold underscores (`cover_v2Block`). It never holds `_<n>_`:
// that is where a field's id starts, past its block's.
const BLOCK_ID = /^ko_([A-Za-z](?:[A-Za-z0-9]|_(?!\d+_))*)_(\d+)$/;

const idOfPath = (path) => path.replace('.', '_');

module.exports = { BLOCK_ID, idOfPath };
