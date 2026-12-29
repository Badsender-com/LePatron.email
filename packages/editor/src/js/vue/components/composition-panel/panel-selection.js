'use strict';

const { SelectionMixin } = require('../block-builder-modal/selection.js');

// The selection of the panel: the modal's (selection.js), where the row of a
// selected element shows with it, and where a row can be chosen as a whole.
//
// A Vue 2 mixin, last of the panel's: it overrides rules of the selection.

const PanelSelectionMixin = {
  mixins: [SelectionMixin],

  computed: {
    // The selected row, or the one the selected element sits in. In
    // selection.js a row is selected or an element is: here both show at once.
    selectedRowId() {
      const { selection } = this;
      if (!selection) return null;
      if (selection.kind === 'row') return selection.id;
      const place = this.locateElement(selection.id);
      return place ? place.row.id : null;
    },
  },

  methods: {
    isRowSelected(row) {
      const { selection } = this;
      return Boolean(
        selection && selection.kind === 'row' && selection.id === row.id
      );
    },

    // A row chosen as a whole, not by one of its columns: the whole of it is
    // marked, here and in the email. The palette adds to its first column.
    selectRow(id) {
      this.selectColumn(id, 0);
      if (id) this.selection = { ...this.selection, whole: true };
    },

    restoreSelection(saved) {
      if (saved && saved.whole) this.selectRow(saved.id);
      else SelectionMixin.methods.restoreSelection.call(this, saved);
    },
  },
};

module.exports = { PanelSelectionMixin };
