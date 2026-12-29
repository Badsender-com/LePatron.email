'use strict';

const {
  ElementSettingsComponent,
  LABEL_KEYS,
} = require('../block-builder-modal/element-settings.js');
const {
  FIELD_GROUPS,
  fieldsOf,
} = require('../block-builder-modal/element-fields.js');
const ColorField = require('../image-editor/color-field');
const { ElementListMixin } = require('../block-builder-modal/element-list.js');
const { RowSettingsMixin } = require('../block-builder-modal/row-settings.js');
const {
  RowSpacingMixin,
} = require('../block-builder-modal/row-spacing-settings.js');
const {
  RowLayoutBarMixin,
} = require('../block-builder-modal/row-layout-bar.js');
const { RowActionsMixin } = require('../block-builder-modal/row-actions.js');
const { TOOLS } = require('../../../ext/composition-panel/view-model.js');
const {
  generate,
} = require('../../../../../../shared/block-builder/generate.js');
const {
  elementsOfState,
} = require('../../../../../../shared/block-builder/composition.js');
const { ModelSyncMixin } = require('./model-sync.js');
const { PanelSelectionMixin } = require('./panel-selection.js');
const { StructureTreeMixin } = require('./structure-tree.js');
const { TreeDragMixin } = require('./tree-drag.js');
const { BlockSettingsMixin } = require('./block-settings.js');
const { CanvasMarkMixin } = require('./canvas-mark.js');
const { CanvasEditingMixin } = require('./canvas-editing.js');
const {
  withSlotTokens,
} = require('../../../ext/composition-panel/slot-template.js');
const template = require('./composition-template.js');

// The panel of a composed block, in the left bar: its content, its structure
// and its styles, one tab each, written to the email as they change.
//
// The operations and the settings are the modal's own (block-builder-modal/):
// what differs is that there is no preview — the canvas is one — and nothing to
// apply. Mounted by vue/compositionPanelPlugin.js.

const PALETTE_ICONS = {
  text: 'lucide-type',
  image: 'lucide-image',
  button: 'lucide-square',
  divider: 'lucide-minus',
  spacer: 'lucide-align-vertical-distribute-center',
};

// The fields set by a run of events: typing, or a colour being dragged. The
// others — an image chosen, an alignment pressed — are a step each.
const PRESSED_FIELDS = new Set(['align', 'src']);

const contentFieldsOf = (element) =>
  fieldsOf(element.type, FIELD_GROUPS.CONTENT);

const CompositionPanel = {
  name: 'CompositionPanel',
  components: { ElementSettings: ElementSettingsComponent, ColorField },
  // panel-selection.js last: it overrides rules of the selection.
  mixins: [
    ModelSyncMixin,
    ElementListMixin,
    RowSettingsMixin,
    RowSpacingMixin,
    RowLayoutBarMixin,
    RowActionsMixin,
    BlockSettingsMixin,
    CanvasMarkMixin,
    CanvasEditingMixin,
    TreeDragMixin,
    StructureTreeMixin,
    PanelSelectionMixin,
  ],
  props: {
    vm: { type: Object, required: true },
  },
  data: () => ({
    tool: TOOLS.BLOCKS,
    tools: TOOLS,
    contentGroup: FIELD_GROUPS.CONTENT,
    stylesGroup: FIELD_GROUPS.STYLES,
    stackSpacingInStructure: false,
  }),
  computed: {
    settingsLabels() {
      return LABEL_KEYS.reduce((labels, key) => {
        labels[key] = this.vm.t(key);
        return labels;
      }, {});
    },

    // The elements « Contenu » shows, in the order of the block: a divider or
    // a spacer says nothing, and a text is written in the email.
    contentElements() {
      return elementsOfState(this.state).filter((element) =>
        contentFieldsOf(element).some(
          (field) => field.key !== this.typedInCanvas(element)
        )
      );
    },

    contentIsEmpty() {
      return !elementsOfState(this.state).some(
        (element) => contentFieldsOf(element).length > 0
      );
    },

    noContentMessage() {
      return this.vm.t(
        this.contentIsEmpty ? 'composition-no-content' : 'composition-only-texts'
      );
    },

    // What the canvas shows of the block, its texts and images left to the
    // tools that edit them there (canvas-editing.js). Or null for its stored
    // markup: while that is not what composing would write, the email shows
    // what it holds.
    canvasMarkup() {
      if (!this.hasBlock || this.rebuildsMarkup || this.replacesExistingMarkup) {
        return null;
      }
      return generate(withSlotTokens(this.state), {
        elementIds: true,
        // Every row, or one holding only blank elements would not show.
        chrome: true,
      });
    },

    // "Row 2", in the path and over the row's settings.
    rowTitle() {
      return this.vm.t('block-builder-row-title', {
        n: this.selectedRowIndex + 1,
      });
    },

    refusalMessage() {
      if (!this.refusal) return '';
      return this.refusal === 'rows'
        ? this.vm.t('block-builder-too-many-rows', { max: this.maxRows })
        : this.vm.t('block-builder-too-large');
    },
  },
  watch: {
    canvasMarkup(markup) {
      this.vm.openCompositionMarkup(markup);
    },
  },
  methods: {
    showTool(tool) {
      this.tool = tool;
    },

    /**
     * Selects what a click in the canvas aimed at (canvas-markup.js): an
     * element, a column, or the block itself.
     *
     * @param {Object} block
     * @param {Object|null} target
     */
    selectTarget(block, target) {
      if (block !== this.block) return;
      if (target && target.elementId && this.locateElement(target.elementId)) {
        this.selectElement(target.elementId);
        this.selectImageItem();
        if (this.tool !== TOOLS.STRUCTURE) {
          this.focusInCanvas(target.elementId, target.point);
        }
      } else if (target && target.rowId && this.rowById(target.rowId)) {
        this.selectColumn(target.rowId, target.column);
        this.unfoldRow(target.rowId);
      } else this.selectElement(null);
      this.revealSelected();
    },

    // The section of the element clicked in the email may be out of sight.
    revealSelected() {
      this.$nextTick(() => {
        const section = this.$el.querySelector('.lp-comp__section--on');
        if (section && section.scrollIntoView) {
          section.scrollIntoView({ block: 'nearest' });
        }
      });
    },

    // The row in the tree says its place and its structure: what it holds is
    // listed right under it.
    rowName(row, index) {
      const { length } = row.columns;
      return length === 1
        ? this.vm.t('composition-row-one', { n: index + 1 })
        : this.vm.t('composition-row', { n: index + 1, count: length });
    },

    elementName(element) {
      const entry = this.palette.find((item) => item.type === element.type);
      return entry ? this.vm.t(entry.labelKey) : element.type;
    },

    paletteIcon(type) {
      return PALETTE_ICONS[type];
    },

    applySetting(element, { key, value }) {
      if (element[key] === value) return;
      this.nameGesture(
        PRESSED_FIELDS.has(key) ? null : `${element.id}:${key}`
      );
      // A key absent from the element's defaults would not be reactive.
      this.$set(element, key, value);
    },
  },
  template,
};

module.exports = { CompositionPanel };
