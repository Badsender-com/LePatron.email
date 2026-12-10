'use strict';

const AngleControl = require('./angle-control');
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
    // the selected layer, to turn by hand
    selected: { type: Object, default: null },
    messages: { type: Object, required: true },
  },
  data: () => ({
    // the icon of each kind of layer
    icons: {
      text: 'lucide-type',
      image: 'lucide-image',
      rectangle: 'lucide-square',
      ellipse: 'lucide-circle',
    },
  }),
  computed: {
    inFront() {
      return [...this.layers].reverse();
    },
  },
  methods: {
    // What names a layer in the list: its words, for a text
    label(layer) {
      if (layer.type === 'image') {
        return layer.label || this.messages.editor_image_layer;
      }
      if (layer.type === 'rectangle' || layer.type === 'ellipse') {
        return this.messages[`editor_shape_${layer.type}`];
      }
      return layer.text.trim() || this.messages.editor_text_empty;
    },
  },
};
