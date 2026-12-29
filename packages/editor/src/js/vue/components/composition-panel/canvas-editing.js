'use strict';

const ko = require('knockout');
const {
  ELEMENT_ATTRIBUTE,
} = require('../../../../../../shared/block-builder/generate.js');
const {
  slotOf,
  takeSlotNode,
} = require('../../../ext/composition-panel/slot-template.js');
const {
  canvasRichText,
} = require('../../../ext/composition-panel/canvas-rich-text.js');
const {
  canvasPlainText,
} = require('../../../ext/composition-panel/canvas-plain-text.js');
const { canvasImage } = require('../../../ext/composition-panel/canvas-image.js');
const { STARTERS } = require('../block-builder-modal/element-settings.js');

// The texts and images of the open block, edited in the email itself: each
// slot of what the canvas has just rendered (slot-template.js) is given its
// tool, which reads and writes the composition as the panel's fields do.
//
// A Vue 2 mixin. The component is expected to provide `vm`, `state`,
// `hasBlock`, `locateElement`, `selectElement`, `selectedElementId`,
// `applySetting` and `endGesture`.

const TOOLS = {
  'rich-text': canvasRichText,
  'plain-text': canvasPlainText,
  image: canvasImage,
};

// What `vm.selectedItem` holds for an image of ours: the gallery fills it.
const ITEM = 'composition:';

const CanvasEditingMixin = {
  watch: {
    selectedElementId() {
      this.selectImageItem();
    },
  },

  // Not data: Vue would walk the canvas's nodes to observe them.
  created() {
    this.slots = new Map();
    this.focusRequest = null;
    this.vm.editInCanvas = this.editInCanvas;
    this.itemSubscription = this.vm.selectedItem
      ? this.vm.selectedItem.subscribe(this.onItemSelected)
      : null;
  },

  beforeDestroy() {
    this.vm.editInCanvas = null;
    if (this.itemSubscription) this.itemSubscription.dispose();
  },

  methods: {
    elementById(id) {
      const place = this.locateElement(id);
      return place ? place.column.elements[place.index] : null;
    },

    /**
     * What of an element « Contenu » leaves to the email. Nothing in a block
     * opened on an older generator's markup, shown as stored: there the panel
     * is the only place to write, until the block is opened again.
     *
     * @returns {string|null} a key of the element
     */
    typedInCanvas(element) {
      const slot = this.typesInPanel ? null : slotOf(element);
      return slot && slot.tool !== 'image' ? slot.key : null;
    },

    /**
     * Called by the canvas each time it has rendered the open block.
     *
     * @param {HTMLElement} root what it rendered into
     * @param {Object} context its binding context
     */
    editInCanvas(root, context) {
      this.slots = new Map();
      if (!this.hasBlock) return;
      root.querySelectorAll(`[${ELEMENT_ATTRIBUTE}]`).forEach((rendered) => {
        const id = rendered.getAttribute(ELEMENT_ATTRIBUTE);
        const slot = slotOf(this.elementById(id));
        const node = slot && takeSlotNode(rendered, slot);
        if (node) this.editSlot(id, slot, node, context);
      });
      const request = this.focusRequest;
      this.focusRequest = null;
      if (request && request.id === this.selectedElementId) {
        this.focusInCanvas(request.id, request.point);
      }
      this.selectImageItem();
    },

    editSlot(id, { key, tool }, node, context) {
      const read = () => {
        const element = this.elementById(id);
        return element ? element[key] || '' : null;
      };
      const starter = STARTERS[this.elementById(id).type];
      const edited = TOOLS[tool]({
        node,
        context,
        value: read(),
        placeholder: starter ? this.vm.t(starter.labelKey) : '',
        write: (value) => {
          const element = this.elementById(id);
          if (element) this.applySetting(element, { key, value });
        },
        leave: () => this.endGesture(),
        item: `${ITEM}${id}`,
        imagesUrl: this.vm.metadata ? this.vm.metadata.imagesUrl.images : '',
      });
      this.slots.set(id, edited);

      const unwatch = this.$watch(read, (value) => {
        if (value !== null) edited.set(value);
      });
      ko.utils.domNodeDisposal.addDisposeCallback(edited.host || node, () => {
        unwatch();
        edited.dispose();
        if (this.slots.get(id) === edited) this.slots.delete(id);
      });
    },

    /**
     * The caret where the click was. The click that opens the block comes
     * before its texts can be edited: then as soon as they can.
     */
    focusInCanvas(id, point) {
      const slot = this.slots.get(id);
      if (slot) slot.focus(point);
      else this.focusRequest = { id, point };
    },

    onItemSelected(item) {
      if (typeof item !== 'string' || !item.startsWith(ITEM)) return;
      const id = item.slice(ITEM.length);
      if (id !== this.selectedElementId && this.elementById(id)) {
        this.selectElement(id);
        this.revealSelected();
      }
    },

    // The image selected here is the one a click in the gallery fills.
    selectImageItem() {
      const { selectedItem } = this.vm;
      if (!selectedItem) return;
      const slot = slotOf(this.elementById(this.selectedElementId));
      if (slot && slot.tool === 'image') {
        selectedItem(`${ITEM}${this.selectedElementId}`);
      } else if (String(selectedItem()).startsWith(ITEM)) selectedItem(null);
    },
  },
};

module.exports = { CanvasEditingMixin };
