'use strict';

const { SHAPE_TYPES } = require('../../../image-editor/shape-geometry');

/**
 * What names a layer to the user: its words for a text, the name of its file
 * for an image, what it is for a shape.
 * @param {object} layer
 * @param {object} messages the translated strings of the editor
 * @returns {string}
 */
module.exports = function layerLabel(layer, messages) {
  if (layer.name) return layer.name;
  if (layer.type === 'image') {
    return layer.label || messages.editor_image_layer;
  }
  if (SHAPE_TYPES.includes(layer.type)) {
    return messages[`editor_shape_${layer.type}`];
  }
  return layer.text.trim() || messages.editor_text_empty;
};
