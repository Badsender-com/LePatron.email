'use strict';

const ROW_SHAPE = require('../block-builder-modal/structure-template.js');

// « Structure »: what can be added, the rows of the block with what they hold,
// and the shape of the row being worked on (the modal's own).

// The actions of the selected item, a row or an element: one markup for both.
const actions = ({ up, down, canUp, canDown, duplicate, full, remove, names }) => `
            <span class="lp-comp__actions">
              <button type="button" data-tree-move="up" :disabled="!${canUp}" :title="vm.t('${names.up}')" :aria-label="vm.t('${names.up}')" @click="${up}"><span class="lucide lucide-chevron-up" aria-hidden="true"></span></button>
              <button type="button" data-tree-move="down" :disabled="!${canDown}" :title="vm.t('${names.down}')" :aria-label="vm.t('${names.down}')" @click="${down}"><span class="lucide lucide-chevron-down" aria-hidden="true"></span></button>
              <button type="button" :disabled="${full}" :title="vm.t('${names.duplicate}')" :aria-label="vm.t('${names.duplicate}')" @click="${duplicate}"><span class="lucide lucide-copy" aria-hidden="true"></span></button>
              <button type="button" class="lp-comp__action--remove" :title="vm.t('${names.remove}')" :aria-label="vm.t('${names.remove}')" @click="${remove}"><span class="lucide lucide-trash-2" aria-hidden="true"></span></button>
            </span>`;

const ROW_ACTIONS = actions({
  up: 'moveRowBeside(-1)',
  down: 'moveRowBeside(1)',
  canUp: 'canMoveRow(-1)',
  canDown: 'canMoveRow(1)',
  duplicate: 'duplicateSelectedRow',
  full: 'rowLimitReached',
  remove: 'onRowDeleteClick',
  names: {
    up: 'block-builder-move-row-up',
    down: 'block-builder-move-row-down',
    duplicate: 'block-builder-duplicate-row',
    remove: 'block-builder-delete-row',
  },
});

const ELEMENT_ACTIONS = actions({
  up: 'moveElementBeside(element.id, -1)',
  down: 'moveElementBeside(element.id, 1)',
  canUp: 'canMoveElement(element.id, -1)',
  canDown: 'canMoveElement(element.id, 1)',
  duplicate: 'duplicateElement(element.id)',
  full: 'false',
  remove: 'removeSelected',
  names: {
    up: 'block-builder-move-up',
    down: 'block-builder-move-down',
    duplicate: 'composition-duplicate',
    remove: 'block-builder-remove',
  },
});

module.exports = `    <div v-else-if="tool === tools.STRUCTURE">
      <div class="lp-comp__section">
        <p class="lp-comp__title">{{ vm.t('block-builder-add') }}</p>
        <div class="lp-comp__palette">
          <button
            v-for="item in palette"
            :key="item.type"
            type="button"
            class="lp-comp__tile"
            @click="addFromPalette(item.type)"><span class="lucide" :class="paletteIcon(item.type)" aria-hidden="true"></span>{{ vm.t(item.labelKey) }}</button>
        </div>
      </div>

      <div class="lp-comp__section">
        <p class="lp-comp__title">{{ vm.t('composition-rows') }}</p>
        <ul
          class="lp-comp__tree"
          :class="{ 'lp-comp__tree--drop-end': rowDropIndex === state.rows.length }"
          @dragenter="handleRowDragOver"
          @dragover="handleRowDragOver"
          @dragleave="handleRowDragLeave"
          @drop="handleRowDrop">
          <li
            v-for="(row, rowIndex) in state.rows"
            :key="row.id"
            data-tree-row
            class="lp-comp__row"
            :class="{
              'lp-comp__row--on': isRowSelected(row),
              'lp-comp__row--dragged': row.id === draggingRowId,
              'lp-comp__row--drop-before': rowIndex === rowDropIndex
            }">
            <div class="lp-comp__row-head">
              <span
                v-if="state.rows.length > 1"
                class="lp-comp__grip"
                draggable="true"
                :title="vm.t('composition-drag-row')"
                aria-hidden="true"
                @dragstart="startTreeDrag(row.id, $event)"
                @drag.stop
                @dragend="handleDragEnd"><span class="lucide lucide-grip-vertical"></span></span>
              <button
                type="button"
                class="lp-comp__fold"
                :aria-expanded="String(!isRowFolded(row))"
                :title="foldLabel(row)"
                :aria-label="foldLabel(row) + ' ' + (rowIndex + 1)"
                @click="toggleRow(row)"><span class="lucide" :class="isRowFolded(row) ? 'lucide-chevron-right' : 'lucide-chevron-down'" aria-hidden="true"></span></button>
              <button type="button" class="lp-comp__name" :aria-pressed="String(isRowSelected(row))" @click="selectRow(row.id)">{{ rowName(row, rowIndex) }}<span v-if="isRowFolded(row)" class="lp-comp__row-holds">{{ rowHolds(row) }}</span></button>
              <template v-if="isRowSelected(row)">${ROW_ACTIONS}</template>
            </div>
            <div v-if="!isRowFolded(row)" class="lp-comp__row-body">
              <template v-for="(column, columnIndex) in row.columns">
                <button
                  v-if="row.columns.length > 1"
                  :key="'name-' + columnIndex"
                  type="button"
                  class="lp-comp__column-name"
                  :class="{ 'lp-comp__column-name--on': isColumnSelected(row, columnIndex) }"
                  :aria-pressed="String(isColumnSelected(row, columnIndex))"
                  @click="selectColumn(row.id, columnIndex)">{{ vm.t('block-builder-column-label', { n: columnIndex + 1 }) }}</button>
                <p v-if="column.elements.length === 0" :key="'empty-' + columnIndex" class="lp-comp__column-empty">{{ vm.t('composition-column-empty') }}</p>
                <ul v-else :key="'elements-' + columnIndex" class="lp-comp__elements">
                  <li v-for="element in column.elements" :key="element.id" class="lp-comp__item" :class="{ 'lp-comp__item--on': element.id === selectedElementId }">
                    <span class="lucide lp-comp__icon" :class="paletteIcon(element.type)" aria-hidden="true"></span>
                    <button type="button" class="lp-comp__name" :aria-pressed="String(element.id === selectedElementId)" @click="selectElement(element.id)">{{ labelFor(element) }}</button>
                    <template v-if="element.id === selectedElementId">${ELEMENT_ACTIONS}</template>
                  </li>
                </ul>
              </template>
            </div>
          </li>
        </ul>
        <button
          ref="addRowButton"
          type="button"
          class="bb-modal__add-row"
          :disabled="rowLimitReached"
          @click="addRow">{{ addRowLabel }}</button>
      </div>

      <div v-if="selectedRow" class="lp-comp__section">
${ROW_SHAPE}
      </div>
    </div>`;
