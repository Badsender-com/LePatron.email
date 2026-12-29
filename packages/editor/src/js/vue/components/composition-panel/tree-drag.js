'use strict';

const { RowDragMixin } = require('../block-builder-modal/row-drag.js');
const { PageGuardMixin } = require('../block-builder-modal/page-guard.js');

// Dragging a row of « Structure » by its handle: the gesture of the modal's
// list of rows (row-drag.js), without the preview the modal's drags go through
// (drag-surface.js), whose part of it is here.
//
// A Vue 2 mixin. The component is expected to provide `state`, `selection`,
// `selectRow` and `restoreSelection` (panel-selection.js), and `moveRow`
// (row-actions.js).

const TreeDragMixin = {
  mixins: [PageGuardMixin, RowDragMixin],

  data: () => ({ draggingRowId: null }),

  created() {
    // Not reactive: nothing renders off it.
    this.selectionBeforeDrag = null;
  },

  methods: {
    // The handle is what is held, the row what is moved: its card follows the
    // cursor.
    startTreeDrag(rowId, event) {
      const card = event.currentTarget.closest('.lp-comp__row-head');
      if (card && event.dataTransfer && event.dataTransfer.setDragImage) {
        event.dataTransfer.setDragImage(card, 0, card.offsetHeight / 2);
      }
      this.startRowDrag(rowId, event);
    },

    // A drag whose end never came is ended by the next one.
    endLostDrag() {
      if (this.draggingRowId) this.handleDragEnd();
    },

    // Dropped, the row is no longer the one dragged (handleRowDrop): still
    // there, it was let go elsewhere, and what was selected comes back.
    handleDragEnd() {
      if (this.draggingRowId) this.restoreSelection(this.selectionBeforeDrag);
      this.releasePage();
      this.draggingRowId = null;
      this.rowDropIndex = null;
    },
  },
};

module.exports = { TreeDragMixin };
