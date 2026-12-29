'use strict';

const {
  ELEMENT_ATTRIBUTE,
  COLUMN_ROW_ATTRIBUTE,
  COLUMN_INDEX_ATTRIBUTE,
} = require('../../../../../../shared/block-builder/generate.js');

// The selected element, column or row, marked in the canvas.
//
// By a rule rather than a class on its node: the block is rendered again on
// every change, and each render would drop the class.
//
// A Vue 2 mixin. The component is expected to provide `selection`, `hasBlock`
// and `state` (panel-selection.js, model-sync.js).

const BLOCK = '#main-wysiwyg-area .editable.block.selected';
const quoted = (value) => `"${String(value).replace(/["\\]/g, '\\$&')}"`;

/**
 * A whole row: the table of its columns. The only row of a block may be written
 * without columns (generate.js, renderedFlatRow): then the table of its
 * elements.
 */
function rowSelector(id, only) {
  const columns = `${BLOCK} table:has(> tbody > tr > td > [${COLUMN_ROW_ATTRIBUTE}=${quoted(id)}])`;
  if (!only) return columns;
  return `${columns},${BLOCK} table:has(> tbody > tr > td[${ELEMENT_ATTRIBUTE}])`;
}

const CanvasMarkMixin = {
  computed: {
    markSelector() {
      const { selection } = this;
      if (!this.hasBlock || !selection) return '';
      if (selection.kind === 'element') {
        return `${BLOCK} [${ELEMENT_ATTRIBUTE}=${quoted(selection.id)}]`;
      }
      if (selection.whole) {
        return rowSelector(selection.id, this.state.rows.length === 1);
      }
      return (
        `${BLOCK} [${COLUMN_ROW_ATTRIBUTE}=${quoted(selection.id)}]` +
        `[${COLUMN_INDEX_ATTRIBUTE}="${Number(selection.column) || 0}"]`
      );
    },
  },
  watch: {
    markSelector(selector) {
      this.markSheet.textContent = selector
        ? `${selector}{outline:2px solid var(--accent) !important;outline-offset:-2px;}`
        : '';
      if (!selector) return;
      // Chosen in the panel, it may be out of sight in the email.
      this.$nextTick(() => {
        const node = document.querySelector(selector);
        if (node && node.scrollIntoView) {
          node.scrollIntoView({ block: 'nearest' });
        }
      });
    },
  },
  created() {
    this.markSheet = document.createElement('style');
    document.head.appendChild(this.markSheet);
  },
  beforeDestroy() {
    this.markSheet.remove();
  },
};

module.exports = { CanvasMarkMixin };
