'use strict';

const ColorField = require('./color-field');
const layerLabel = require('./layer-label');
const template = require('./shadow-options.template.js');

// A colour dragged through the picker is one colour chosen, not a hundred
const COLOR_SETTLES_AFTER = 300;
// What a shadow is when it is first given: close and soft, which is what a drop
// shadow is for
const FIRST_SHADOW = { color: '#000000', offsetX: 4, offsetY: 4, blur: 8 };

/**
 * The options of the shadow tool (ADR 0033). It shows the shadow of what it is
 * given, the base image or the layer selected, and tells what the user asked
 * for: `shadow` with `{ target, value }`, `target` being 'base' or the id of the
 * layer, and `value` the whole shadow, or null to take it off.
 */
module.exports = {
  template,
  components: { ColorField },
  props: {
    // the shadow of the base image, or null
    base: { type: Object, default: null },
    // the selected layer, whatever its kind
    layer: { type: Object, default: null },
    messages: { type: Object, required: true },
  },
  data() {
    return {
      // what the shadow is for: the base image, or the selected layer
      editing: this.layer ? 'layer' : 'base',
      fields: [
        { name: 'offsetX', min: -500, label: () => 'X' },
        { name: 'offsetY', min: -500, label: () => 'Y' },
        { name: 'blur', min: 0, label: (messages) => messages.editor_shadow_blur_short },
      ],
    };
  },
  computed: {
    target() {
      return this.editing === 'layer' && this.layer ? this.layer : null;
    },
    targetId() {
      return this.target ? this.target.id : 'base';
    },
    shadow() {
      return this.target ? this.target.shadow : this.base;
    },
    layerLabel() {
      return this.layer ? layerLabel(this.layer, this.messages) : '';
    },
  },
  watch: {
    // picking another layer, or none, is giving that one a shadow
    'layer.id'(id) {
      this.editing = id ? 'layer' : 'base';
    },
  },
  beforeDestroy() {
    this.settleColor();
  },
  methods: {
    emit(value, target = this.targetId) {
      this.$emit('shadow', { target, value });
    },
    add() {
      this.emit({ ...FIRST_SHADOW });
    },
    remove() {
      this.emit(null);
    },
    numberTo(name, event) {
      const typed = event.target.value.trim();
      const value = Number(typed);
      if (typed === '' || !Number.isFinite(value) || (name === 'blur' && value < 0)) {
        // not a size: the field goes back to the one there is
        event.target.value = this.shadow[name];
        return;
      }
      this.emit({ ...this.shadow, [name]: value });
    },
    colorTo(color) {
      this.pending = { color, target: this.targetId, shadow: this.shadow };
      clearTimeout(this.timer);
      this.timer = setTimeout(this.settleColor, COLOR_SETTLES_AFTER);
    },
    settleColor() {
      clearTimeout(this.timer);
      if (!this.pending) return;
      const { color, target, shadow } = this.pending;
      this.pending = null;
      this.emit({ ...shadow, color }, target);
    },
  },
};
