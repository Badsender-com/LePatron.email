'use strict';

const { SHAPE_TYPES: SHAPES } = require('../../../image-editor/shape-geometry');

// The layer that is selected, seen by what each tool can do with it: the
// computed properties of the editor, kept apart so that it stays readable. They
// run on it: `this` is the editor, with its `layers`, `selectedId` and session.
module.exports = {
    // every layer that is picked: the one the tools follow, then the others
    selection() {
      return this.selectedId ? [this.selectedId, ...this.alsoSelected] : [];
    },
    selectedLayer() {
      return this.layers.find((layer) => layer.id === this.selectedId) || null;
    },
    // the selected layer, when it has corners to round
    selectedRounded() {
      const layer = this.selectedLayer;
      return layer && this.session.can('corners', layer.id) ? layer : null;
    },
    // the selected layer, when it is a shape
    selectedShape() {
      const layer = this.selectedLayer;
      return layer && SHAPES.includes(layer.type) ? layer : null;
    },
    // the selected layer, when it is a text
    selectedText() {
      const layer = this.selectedLayer;
      return layer && layer.type === 'text' ? layer : null;
    },
};
