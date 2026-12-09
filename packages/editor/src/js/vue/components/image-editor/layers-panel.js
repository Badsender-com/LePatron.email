'use strict';

const AngleControl = require('./angle-control');
const layerLabel = require('./layer-label');
const template = require('./layers-panel.template.js');

/**
 * The layers panel of the image editor (ADR 0033): select, reorder, hide and
 * delete. It shows what it is given and tells what the user asked for, through
 * `select`, `toggle`, `move` ({ id, where }), `remove` and `rotate` (the angle
 * given to the selected layer).
 */
module.exports = {
  template,
  components: {
    AngleControl,
    ColorField: require('./color-field'),
    StrokeOptions: require('./stroke-options'),
  },
  props: {
    // from the back to the front, as the session has them
    layers: { type: Array, required: true },
    selectedId: { type: String, default: null },
    // all the layers that are picked, the one the tools follow among them
    selectedIds: { type: Array, default: () => [] },
    // the selected layer, to turn by hand
    selected: { type: Object, default: null },
    messages: { type: Object, required: true },
  },
  data: () => ({
    // the layer being dragged, by its id
    dragged: null,
    // the row the pointer is over while it is
    overIndex: null,
    // the icon of each kind of layer
    icons: {
      text: 'lucide-type',
      image: 'lucide-image',
      rectangle: 'lucide-square',
      ellipse: 'lucide-circle',
    },
  }),
  beforeDestroy() {
    this.settleShapeColor();
    this.cancelDrag();
  },
  computed: {
    alignEdges: () => [
      ['left', 'lucide-align-start-vertical'],
      ['center', 'lucide-align-center-vertical'],
      ['right', 'lucide-align-end-vertical'],
      ['top', 'lucide-align-start-horizontal'],
      ['middle', 'lucide-align-center-horizontal'],
      ['bottom', 'lucide-align-end-horizontal'],
    ],
    inFront() {
      return [...this.layers].reverse();
    },
  },
  methods: {
    // A colour dragged through the picker is one colour chosen: the shape is
    // given it when the user has stopped for a moment, with the id of the shape
    shapeColorTo(color) {
      this.pendingColor = { color, id: this.selected.id };
      clearTimeout(this.colorTimer);
      this.colorTimer = setTimeout(this.settleShapeColor, 300);
    },
    settleShapeColor() {
      clearTimeout(this.colorTimer);
      if (!this.pendingColor) return;
      const { color, id } = this.pendingColor;
      this.pendingColor = null;
      this.$emit('shape-color', { color }, id);
    },
    // a number of the text, put back to the one there is when it is none
    numberTo(name, event, min) {
      const value = Number(event.target.value);
      if (event.target.value.trim() === '' || !Number.isFinite(value) || value < min) {
        event.target.value = this.selected[name];
        return;
      }
      this.$emit('style', { [name]: value });
    },
    // A layer is dragged by its grip, with the pointer: the browsers' own drag
    // and drop does not start from a row that holds buttons (Firefox), and does
    // not exist on a touch screen
    startDrag(event, id) {
      this.dragged = id;
      this.overIndex = null;
      document.addEventListener('pointermove', this.onDragMove);
      document.addEventListener('pointerup', this.endDrag);
      document.addEventListener('pointercancel', this.cancelDrag);
    },
    onDragMove(event) {
      const row = document
        .elementFromPoint(event.clientX, event.clientY)
        ?.closest('[data-editor-layer]');
      const index = row ? Number(row.getAttribute('data-editor-layer-index')) : null;
      this.overIndex = Number.isInteger(index) ? index : null;
    },
    // The list shows the front first: its place from the back is the other way
    endDrag() {
      const { dragged, overIndex } = this;
      this.cancelDrag();
      if (dragged && overIndex !== null) {
        this.$emit('move-to', {
          id: dragged,
          index: this.layers.length - 1 - overIndex,
        });
      }
    },
    cancelDrag() {
      document.removeEventListener('pointermove', this.onDragMove);
      document.removeEventListener('pointerup', this.endDrag);
      document.removeEventListener('pointercancel', this.cancelDrag);
      this.dragged = null;
      this.overIndex = null;
    },
    // What names a layer in the list: its words, for a text
    label(layer) {
      return layerLabel(layer, this.messages);
    },
  },
};
