'use strict';

const {
  newElementId,
} = require('../../../../../../shared/block-builder/state.js');
const { SelectionMixin } = require('../block-builder-modal/selection.js');

// The tree of « Structure »: the rows of the block, their columns, their
// elements, each with what can be done to it once selected.
//
// A Vue 2 mixin over the ones the modal is made of (selection.js,
// element-list.js, row-settings.js, row-actions.js), which own the operations;
// this adds what a tree needs that two lists did not: moving an element out of
// its column without a drag, and duplicating one.

const StructureTreeMixin = {
  mixins: [SelectionMixin],

  // The rows folded in the tree, by id: how it is looked at, never stored with
  // the block.
  data: () => ({ foldedRows: {} }),

  computed: {
    // The row the shape below the tree is about: the selected one, or the one
    // the selected element sits in. Overrides selection.js, where a row is
    // selected or an element is: here both show at once.
    selectedRowId() {
      const { selection } = this;
      if (!selection) return null;
      if (selection.kind === 'row') return selection.id;
      const place = this.locateElement(selection.id);
      return place ? place.row.id : null;
    },

    // The row the selected element sits in: null while a row is selected.
    selectedElementRowId() {
      return this.selectedElementId ? this.selectedRowId : null;
    },
  },

  watch: {
    // What is selected shows: clicked in the email, added, or moved there.
    selectedElementRowId(id) {
      if (id) this.unfoldRow(id);
    },
  },

  methods: {
    isRowFolded(row) {
      return Boolean(this.foldedRows[row.id]);
    },

    // A row folded over the selected element takes the selection: it would be
    // out of sight.
    toggleRow(row) {
      if (this.isRowFolded(row)) {
        this.unfoldRow(row.id);
        return;
      }
      if (this.selectedElementRowId === row.id) this.selectRow(row.id);
      this.$set(this.foldedRows, row.id, true);
    },

    unfoldRow(id) {
      this.$delete(this.foldedRows, id);
    },

    foldLabel(row) {
      return this.vm.t(
        this.isRowFolded(row) ? 'composition-unfold' : 'composition-fold'
      );
    },

    // What a folded row holds, in the order it reads.
    rowHolds(row) {
      const names = row.columns.reduce(
        (all, { elements }) => all.concat(elements.map(this.elementName)),
        []
      );
      return names.length
        ? names.join(', ')
        : this.vm.t('composition-column-empty');
    },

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

    // Where the palette adds, once a column is chosen.
    isColumnSelected(row, index) {
      return (
        this.isRowSelected(row) &&
        !this.selection.whole &&
        row.columns.length > 1 &&
        this.selection.column === index
      );
    },

    // With nothing selected, at the end of the block: that is where one goes
    // on composing.
    addFromPalette(type) {
      const { rows } = this.state;
      if (!this.selection && rows.length > 0) {
        this.selectRow(rows[rows.length - 1].id);
      }
      this.addElement(type);
    },

    /**
     * Where an element goes, one place up or down: within its column, then
     * into the column before or after it, across rows.
     *
     * @param {string} id
     * @param {number} offset -1 or 1
     * @returns {{rowId: string, columnIndex: number, index: number}|null}
     *   null at the ends of the block
     */
    placeBeside(id, offset) {
      const place = this.locateElement(id);
      if (!place) return null;
      const columns = this.state.rows.reduce(
        (all, row) =>
          all.concat(
            row.columns.map((column, columnIndex) => ({
              rowId: row.id,
              columnIndex,
              column,
            }))
          ),
        []
      );
      const at = columns.findIndex(({ column }) => column === place.column);
      const { elements } = place.column;
      const inside = place.index + offset;
      if (inside >= 0 && inside < elements.length) {
        // A drop position counts the element still in place (moveElement).
        return {
          rowId: columns[at].rowId,
          columnIndex: columns[at].columnIndex,
          index: offset > 0 ? inside + 1 : inside,
        };
      }
      const next = columns[at + offset];
      if (!next) return null;
      return {
        rowId: next.rowId,
        columnIndex: next.columnIndex,
        index: offset > 0 ? 0 : next.column.elements.length,
      };
    },

    canMoveElement(id, offset) {
      return this.placeBeside(id, offset) !== null;
    },

    moveElementBeside(id, offset) {
      const target = this.placeBeside(id, offset);
      if (!target || !this.moveElement(id, target)) return;
      this.keepFocus(offset);
    },

    moveRowBeside(offset) {
      if (this.moveSelectedRow(offset)) this.keepFocus(offset);
    },

    // The item moved, and its buttons with it: the focus stays on the one
    // pressed, or goes to the other at the end of the way.
    keepFocus(offset) {
      this.$nextTick(() => {
        const buttons = ['up', 'down'].map((way) =>
          this.$el.querySelector(`[data-tree-move="${way}"]`)
        );
        const [pressed, other] = offset < 0 ? buttons : buttons.reverse();
        const target = pressed && !pressed.disabled ? pressed : other;
        if (target && !target.disabled) target.focus();
      });
    },

    duplicateElement(id) {
      const place = this.locateElement(id);
      if (!place) return;
      const { elements } = place.column;
      const copy = JSON.parse(JSON.stringify(elements[place.index]));
      copy.id = newElementId();
      elements.splice(place.index + 1, 0, copy);
      this.selectElement(copy.id);
    },
  },
};

module.exports = { StructureTreeMixin };
