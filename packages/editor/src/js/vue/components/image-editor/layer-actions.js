'use strict';

// What the editor does with the layers and the text tool: the methods of the
// component, kept apart so that it stays readable. They run on it: `this` is
// the editor, with its session, its `sync` and the layer that is selected.

const { brandColors } = require('../../../image-editor/brand');
const { SHAPE_TYPES } = require('../../../image-editor/shape-geometry');

// The tools that are about the layer that is picked, and stay open when another
// layer is
const FOLLOWS_THE_PICK = ['corners', 'shadow'];

module.exports = {
  // A text in a box in the middle of the left side, in a size the image can
  // carry: a box, so that the way it is aligned can be seen from the start
  addText() {
    const { width, height } = this.size;
    const id = this.session.addText({
      text: this.messages.editor_text_default,
      x: Math.round(width * 0.1),
      y: Math.round(height * 0.4),
      fontSize: Math.max(16, Math.round(height * 0.08)),
      width: Math.round(width * 0.5),
      wrap: true,
      // in the main colour of the company, when there is one
      ...(brandColors().primary ? { color: brandColors().primary } : {}),
    });
    this.selectedId = id;
    this.sync();
  },

  // Picking a layer, in the panel or on the canvas, opens what edits it
  selectLayer(id) {
    const layer = this.layers.find((candidate) => candidate.id === id);
    const tool = (layer && SHAPE_TYPES.includes(layer.type) && 'shape') ||
      (layer && layer.type === 'image' && 'image') ||
      'text';
    // rounding the corners follows what is picked, it does not leave for its tool
    if (!FOLLOWS_THE_PICK.includes(this.tool) && this.tool !== tool) {
      this.chooseTool(tool);
    }
    this.selectedId = id;
    this.alsoSelected = [];
    this.sync();
  },
  // A layer picked in the panel or on the canvas: alone, or, with shift or ctrl,
  // added to those that are (or taken away from them)
  pickLayer(id, extend = false) {
    if (!id) {
      this.unselectLayer();
      return;
    }
    if (!extend || !this.selectedId) {
      this.selectLayer(id);
      return;
    }
    if (id === this.selectedId) {
      // the one the tools follow goes: the next of the others takes its place
      const [next, ...rest] = this.alsoSelected;
      this.selectedId = next || null;
      this.alsoSelected = rest;
    } else if (this.alsoSelected.includes(id)) {
      this.alsoSelected = this.alsoSelected.filter((other) => other !== id);
    } else {
      this.alsoSelected = [...this.alsoSelected, id];
    }
    this.sync();
  },
  // The empty canvas was picked: no layer is
  unselectLayer() {
    if (this.selectedId === null) return;
    this.selectedId = null;
    this.alsoSelected = [];
    this.sync();
  },
  // A layer was moved, or given another width, on the canvas
  // what was moved is what is picked
  onLayerBox(id, box) {
    this.session.setLayerBox(id, box);
    this.selectLayer(id);
  },

  // The words of a text, typed over it on the canvas: the text is picked first,
  // which draws the layers again, then the field is put over the new drawing
  editTextOnCanvas(id) {
    this.selectLayer(id);
    this.canvas.editText(id, (layerId, words) => {
      this.session.setLayerText(layerId, words);
      this.sync();
    });
  },

  setLayerText(text) {
    this.session.setLayerText(this.selectedId, text);
    this.sync();
  },
  // `id` is the layer the style was meant for, which is not the selected one
  // when the user moved on before a colour settled
  setTextStyle(style, id = this.selectedId) {
    if (this.layers.some((layer) => layer.id === id)) {
      this.session.setTextStyle(id, style);
      this.sync();
    }
  },
  // The outline of a text or a shape; `id` is the layer it was meant for
  setStroke(stroke, id = this.selectedId) {
    if (this.layers.some((layer) => layer.id === id)) {
      this.session.setLayerStroke(id, stroke);
      this.sync();
    }
  },
  // The text goes back to taking the room its words need
  fitTextBox() {
    this.session.setLayerBox(this.selectedId, { width: null, height: null });
    this.sync();
  },
  moveLayer({ id, where }) {
    this.session.moveLayer(id, where);
    this.sync();
  },
  // A layer dragged to a place of the list
  moveLayerTo({ id, index }) {
    this.session.moveLayerTo(id, index);
    this.sync();
  },
  toggleLock(id) {
    const layer = this.layers.find((candidate) => candidate.id === id);
    this.session.setLocked(id, !layer.locked);
    this.sync();
  },
  // The copy is what is picked next, which is what a user goes on with
  duplicateLayer(id) {
    this.selectedId = this.session.duplicateLayer(id);
    this.sync();
  },
  nameLayer(name) {
    this.session.setLayerName(this.selectedId, name);
    this.sync();
  },
  // A slider being dragged is one step, not one for every value it passes
  setOpacity({ value, live }) {
    this.session.setLayerOpacity(this.selectedId, value, { live });
    this.sync();
  },
  alignSelection(edge) {
    this.session.alignLayers(this.selection, edge);
    this.sync();
  },
  distributeSelection(axis) {
    this.session.distributeLayers(this.selection, axis);
    this.sync();
  },
  toggleLayer(id) {
    const layer = this.layers.find((candidate) => candidate.id === id);
    this.session.setVisible(id, !layer.visible);
    this.sync();
  },
  removeLayer(id) {
    this.session.removeLayer(id);
    this.sync();
  },
};
