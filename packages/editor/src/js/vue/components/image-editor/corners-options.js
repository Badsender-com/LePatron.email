'use strict';

const { NAMES, maxRadius } = require('../../../image-editor/corners');
const template = require('./corners-options.template.js');

/**
 * The options of the corners tool (ADR 0033). It shows the corners of what it
 * is given, the base image or the layer selected if that has corners, and tells
 * what the user asked for: `corners` with `{ target, value }`, `target` being
 * 'base' or the id of the layer, and `value` one radius for the four corners
 * or an object with the one to change.
 */
module.exports = {
  template,
  props: {
    // the corners of the base image, and the size of it
    base: { type: Object, required: true },
    baseSize: { type: Object, required: true },
    // the selected layer, when it has corners to round
    layer: { type: Object, default: null },
    messages: { type: Object, required: true },
  },
  data() {
    return {
      // what is being rounded: the base image, or the selected layer
      editing: this.layer ? 'layer' : 'base',
      linked: true,
      names: NAMES,
      // a square, and the arc of the corner the field is for
      paths: {
        topLeft: 'M3 11V8a5 5 0 0 1 5-5h3',
        topRight: 'M9 3h3a5 5 0 0 1 5 5v3',
        bottomRight: 'M17 9v3a5 5 0 0 1-5 5H9',
        bottomLeft: 'M11 17H8a5 5 0 0 1-5-5V9',
      },
    };
  },
  computed: {
    target() {
      return this.editing === 'layer' && this.layer ? this.layer : null;
    },
    corners() {
      return this.target ? this.target.corners : this.base;
    },
    max() {
      const box = this.target || this.baseSize;
      return maxRadius(box.width, box.height);
    },
    layerLabel() {
      const { layer } = this;
      if (!layer) return '';
      return layer.type === 'image'
        ? layer.label || this.messages.editor_image_layer
        : this.messages.editor_shape_rectangle;
    },
  },
  watch: {
    // picking another layer, or none, is rounding that one
    'layer.id'(id) {
      this.editing = id ? 'layer' : 'base';
    },
    // four different radii cannot be one field: the corners start apart
    corners: {
      immediate: true,
      handler(corners) {
        if (this.linked && !NAMES.every((name) => corners[name] === corners.topLeft)) {
          this.linked = false;
        }
      },
    },
  },
  methods: {
    radiusTo(event, name) {
      const typed = event.target.value.trim();
      const radius = Number(typed);
      if (typed === '' || !Number.isFinite(radius) || radius < 0) {
        // not a radius: the field goes back to the one there is
        event.target.value = this.corners[name || 'topLeft'];
        return;
      }
      this.$emit('corners', {
        target: this.target ? this.target.id : 'base',
        value: name ? { [name]: radius } : radius,
      });
    },
    toggleLink() {
      this.linked = !this.linked;
      // joining the corners makes them one: the first leads
      if (this.linked && !NAMES.every((n) => this.corners[n] === this.corners.topLeft)) {
        this.$emit('corners', {
          target: this.target ? this.target.id : 'base',
          value: this.corners.topLeft,
        });
      }
    },
  },
};
