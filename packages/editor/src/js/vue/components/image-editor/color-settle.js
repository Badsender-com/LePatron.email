'use strict';

// A colour dragged through the picker is one colour chosen, not a hundred: the
// session is told when the user has stopped for a moment. A mixin for the
// options of a tool that has a colour field: the colour goes out as `style`,
// `{ color }`, with the id of the layer it was meant for, which is not the
// selected one when the user moved on before it settled.
const COLOR_SETTLES_AFTER = 300;

module.exports = {
  beforeDestroy() {
    this.settleColor();
  },
  methods: {
    colorTo(color) {
      this.pendingColor = color;
      // a tool with no layer to colour (the background) has no id to send
      this.pendingId = this.layer ? this.layer.id : null;
      clearTimeout(this.colorTimer);
      this.colorTimer = setTimeout(this.settleColor, COLOR_SETTLES_AFTER);
    },
    settleColor() {
      clearTimeout(this.colorTimer);
      if (!this.pendingColor) return;
      const color = this.pendingColor;
      this.pendingColor = null;
      this.$emit('style', { color }, this.pendingId);
    },
  },
};
