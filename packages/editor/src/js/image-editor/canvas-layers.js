'use strict';

// The layers of the image, drawn on the canvas (ADR 0033): the texts above the
// image, and the handles of the one that is selected. Konva again, so checked
// in the running app. The session says what the layers are; this draws them,
// tells the editor which one was picked, moved or given another width, and
// tells the session how big the texts came out, which only a canvas can know.

const Konva = require('konva');
const { LINE_HEIGHT } = require('./layers');

const OUTLINE = '#ffffff';
// the handles that give a text its width: the sides, since it is only the
// width that is up to the user, the height is what the words take
const SIDES = ['middle-left', 'middle-right'];
const MIN_WIDTH = 20;

const fontStyle = ({ bold, italic }) =>
  [italic ? 'italic' : '', bold ? 'bold' : ''].filter(Boolean).join(' ') ||
  'normal';

// One text, turned about its middle
function textNode(layer) {
  const node = new Konva.Text({
    text: layer.text,
    fontSize: layer.fontSize,
    fontFamily: layer.fontFamily,
    fontStyle: fontStyle(layer),
    fill: layer.color,
    align: layer.align,
    lineHeight: LINE_HEIGHT,
    ...(layer.width != null ? { width: layer.width } : {}),
    wrap: layer.wrap ? 'word' : 'none',
  });
  const width = node.width();
  const height = node.height();
  node.setAttrs({
    offsetX: width / 2,
    offsetY: height / 2,
    x: layer.x + width / 2,
    y: layer.y + height / 2,
    rotation: layer.rotation,
  });
  return node;
}

/**
 * Draws the visible layers into a Konva container.
 * @param {Konva.Container} target
 * @param {object[]} layers from the back to the front
 * @param {{interactive?: boolean, onSelect?: Function, onBox?: Function}} [options]
 *   interactive layers can be picked and dragged
 * @returns {{nodes: Object<string, Konva.Node>, measured: Object<string, {width: number, height: number}>}}
 */
function drawLayers(target, layers, { interactive = false, onSelect, onBox } = {}) {
  const nodes = {};
  const measured = {};
  layers
    .filter((layer) => layer.visible)
    .forEach((layer) => {
      const node = textNode(layer);
      measured[layer.id] = { width: node.width(), height: node.height() };
      if (interactive) {
        node.setAttrs({ draggable: true });
        // Not on `dragstart`: picking redraws, and a node that is redrawn
        // is a node that is no longer held. A drag picks the layer when it
        // ends, through `onBox`.
        node.on('click tap', () => onSelect(layer.id));
        node.on('dragend', () => {
          onBox(layer.id, {
            x: node.x() - node.offsetX(),
            y: node.y() - node.offsetY(),
          });
        });
      }
      nodes[layer.id] = node;
      target.add(node);
    });
  return { nodes, measured };
}

/**
 * The frame and handles of the selected layer. A text turned by the image
 * can be moved but not stretched: the handles are for the ones that are
 * upright.
 * @param {Konva.Layer} overlay
 * @param {{onBox: (id: string, box: object) => void}} callbacks
 */
function createSelection(overlay, { onBox }) {
  const transformer = new Konva.Transformer({
    rotateEnabled: false,
    flipEnabled: false,
    borderStroke: OUTLINE,
    anchorStroke: '#555',
    anchorFill: '#fff',
    anchorSize: 12,
    enabledAnchors: SIDES,
    ignoreStroke: true,
    boundBoxFunc: (before, after) => (after.width < MIN_WIDTH ? before : after),
  });
  overlay.add(transformer);
  let id = null;

  transformer.on('transformend', () => {
    const [node] = transformer.nodes();
    if (!node || !id) return;
    const width = node.width() * node.scaleX();
    const x = node.x() - node.offsetX() * node.scaleX();
    // the scale is the width, and is given back to the session as such
    node.setAttrs({ scaleX: 1, scaleY: 1 });
    onBox(id, { x, y: node.y() - node.offsetY(), width });
  });

  return {
    // Puts the frame on the node drawn for a layer, or takes it away
    update(selectedId, layers, nodes) {
      const layer = layers.find((candidate) => candidate.id === selectedId);
      const node = layer && nodes[selectedId];
      id = node ? selectedId : null;
      transformer.nodes(node ? [node] : []);
      transformer.enabledAnchors(node && layer.rotation === 0 ? SIDES : []);
    },
    destroy() {
      transformer.destroy();
    },
  };
}

module.exports = { drawLayers, createSelection };
