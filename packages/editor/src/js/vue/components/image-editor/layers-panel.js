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
  components: { AngleControl },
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
    // the icon of each kind of layer
    icons: {
      text: 'lucide-type',
      image: 'lucide-image',
      rectangle: 'lucide-square',
      ellipse: 'lucide-circle',
    },
  }),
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
    dragStart(event, id) {
      this.dragged = id;
      if (event.dataTransfer) {
        event.dataTransfer.effectAllowed = 'move';
        event.dataTransfer.setData('text/plain', id);
      }
    },
    // The list shows the front first: its place from the back is the other way
    dropOn(index) {
      if (!this.dragged) return;
      this.$emit('move-to', {
        id: this.dragged,
        index: this.layers.length - 1 - index,
      });
      this.dragged = null;
    },
    // What names a layer in the list: its words, for a text
    label(layer) {
      return layerLabel(layer, this.messages);
    },
  },
};
