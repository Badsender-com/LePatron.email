'use strict';

const ko = require('knockout');
const { BLOCK_BUILDER_BLOCK } = require('../synthetic-blocks/block-types.js');
const {
  generate,
  ELEMENT_ATTRIBUTE,
  COLUMN_ROW_ATTRIBUTE,
  COLUMN_INDEX_ATTRIBUTE,
} = require('../../../../../shared/block-builder/generate.js');
const {
  parseState,
} = require('../../../../../shared/block-builder/state.js');

// What the canvas shows of a composed block, for whoever composes it there, and
// what a click on it aims at. The export never comes through here: it carries
// the stored markup, byte for byte.

/**
 * The stored markup of a block with its elements marked, so that a click on one
 * can name it. The stored markup itself when the generator would not write the
 * same today: the canvas shows what is sent, marks or not.
 *
 * @param {Object} block the block, unwrapped
 * @param {string} html its stored markup
 * @returns {string}
 */
function markedMarkup(block, html) {
  if (!html) return html;
  const state = parseState(ko.unwrap(block[BLOCK_BUILDER_BLOCK.stateProperty]));
  if (!state || generate(state) !== html) return html;
  return generate(state, { elementIds: true });
}

/**
 * What an event in the canvas landed on: an element, else a column (they are
 * marked while the structure shows), else nothing.
 *
 * Read off the event's own node: selecting the block may already have rendered
 * it again, but the nodes it replaced keep their parents.
 *
 * @param {Event} [evt]
 * @returns {{elementId: string, point: {x: number, y: number}}|
 *   {rowId: string, column: number}|null}
 */
function targetOf(evt) {
  const node = evt && evt.target;
  if (!node || typeof node.closest !== 'function') return null;
  const element = node.closest(`[${ELEMENT_ATTRIBUTE}]`);
  if (element) {
    return {
      elementId: element.getAttribute(ELEMENT_ATTRIBUTE),
      point: { x: evt.clientX, y: evt.clientY },
    };
  }

  const selector = `[${COLUMN_ROW_ATTRIBUTE}]`;
  // The column's box is only as tall as what it holds: its cell counts too.
  const cell = node.closest('td');
  const column = node.closest(selector) || (cell && cell.querySelector(selector));
  if (!column) return null;
  return {
    rowId: column.getAttribute(COLUMN_ROW_ATTRIBUTE),
    column: Number(column.getAttribute(COLUMN_INDEX_ATTRIBUTE)),
  };
}

module.exports = { markedMarkup, targetOf };
