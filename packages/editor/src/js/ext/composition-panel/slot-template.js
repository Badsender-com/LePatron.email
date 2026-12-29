'use strict';

const {
  elementFor,
} = require('../../../../../shared/block-builder/elements/index.js');

// The composition as the canvas renders it while its texts and images are
// edited there (ADR 0041): the generator's own markup, a token standing in each
// slot edited in place. The token never changes, so neither does the markup
// while one types: the block is not rendered again under the cursor. The tools
// that fill the slots are vue/components/composition-panel/canvas-editing.js.

const TOKEN = 'lp-slot';
const URL_TOKEN = `#${TOKEN}`;

// Settings of the panel the canvas has nothing to show of: left out, or typing
// a link would render the block at each key.
const NOT_SHOWN = ['alt', 'href'];

/** @returns {{key: string, tool: string}|null} what of it is edited in place */
function slotOf(element) {
  const definition = element && elementFor(element.type);
  return (definition && definition.canvasSlot) || null;
}

function withToken(element) {
  const slot = slotOf(element);
  if (!slot) return element;
  const shown = { ...element };
  NOT_SHOWN.forEach((key) => {
    if (key in shown) shown[key] = '';
  });
  shown[slot.key] = slot.tool === 'image' ? URL_TOKEN : TOKEN;
  return shown;
}

function withElements(state, change) {
  return {
    ...state,
    rows: (state.rows || []).map((row) => ({
      ...row,
      columns: (row.columns || []).map((column) => ({
        ...column,
        elements: (column.elements || []).map(change),
      })),
    })),
  };
}

/**
 * @param {Object} state a composition
 * @returns {Object} the same, a token in each slot edited in place
 */
const withSlotTokens = (state) => withElements(state, withToken);

/** The same for its images alone: what a block edits while it is not open. */
const withImageTokens = (state) =>
  withElements(state, (element) => {
    const slot = slotOf(element);
    return slot && slot.tool === 'image' ? withToken(element) : element;
  });

/** The token is no picture: without this, the browser would ask for it. */
function withoutImageTokens(html) {
  return html.split(` src="${URL_TOKEN}"`).join('');
}

/**
 * The node of a rendered element its slot is in, emptied of its token.
 *
 * @param {HTMLElement} root the element, as rendered
 * @param {{tool: string}} slot
 * @returns {HTMLElement|null}
 */
function takeSlotNode(root, slot) {
  if (slot.tool === 'image') return root.querySelector('img');
  const node = Array.from(root.querySelectorAll('*')).find(
    (each) => each.childElementCount === 0 && each.textContent === TOKEN
  );
  if (node) node.textContent = '';
  return node || null;
}

module.exports = {
  slotOf,
  withSlotTokens,
  withImageTokens,
  withoutImageTokens,
  takeSlotNode,
};
