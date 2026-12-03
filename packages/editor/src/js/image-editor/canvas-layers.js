'use strict';

// The layers of the image, drawn on the canvas (ADR 0033): the texts above the
// image, and the handles of the one that is selected. Konva again, so checked
// in the running app. The session says what the layers are; this draws them,
// tells the editor which one was picked, moved or given another width, and
// tells the session how big the texts came out, which only a canvas can know.

const Konva = require('konva');
const { LINE_HEIGHT } = require('./layers');
const { radiiOf } = require('./canvas-corners');
const { createAngleLabel } = require('./canvas-angle');

const OUTLINE = '#ffffff';
// the handles that give a text its width: the sides, since it is only the
// width that is up to the user, the height is what the words take
const SIDES = ['middle-left', 'middle-right'];
// those of a picture: the corners, which keep its proportions
const CORNERS = ['top-left', 'top-right', 'bottom-left', 'bottom-right'];
// those of a shape, which is stretched as the user pleases
const ALL = [...CORNERS, 'top-center', 'middle-left', 'middle-right', 'bottom-center'];
const SHAPES = ['rectangle', 'ellipse'];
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

// One picture, turned about its middle. A picture the canvas does not hold
// (yet) is not drawn.
function imageNode(layer, image) {
  const { width, height } = layer;
  return new Konva.Image({
    image,
    width,
    height,
    cornerRadius: radiiOf(layer.corners),
    offsetX: width / 2,
    offsetY: height / 2,
    x: layer.x + width / 2,
    y: layer.y + height / 2,
    rotation: layer.rotation,
  });
}

// One shape, turned about its middle. An ellipse is the one that fills its box.
function shapeNode(layer) {
  const { width, height, color } = layer;
  const box = {
    width,
    height,
    fill: color,
    offsetX: width / 2,
    offsetY: height / 2,
    x: layer.x + width / 2,
    y: layer.y + height / 2,
    rotation: layer.rotation,
  };
  if (layer.type === 'rectangle') {
    return new Konva.Rect({ ...box, cornerRadius: radiiOf(layer.corners) });
  }
  return new Konva.Shape({
    ...box,
    sceneFunc(context, shape) {
      context.beginPath();
      context.ellipse(width / 2, height / 2, width / 2, height / 2, 0, 0, 2 * Math.PI);
      context.closePath();
      context.fillStrokeShape(shape);
    },
  });
}

/**
 * Draws the visible layers into a Konva container.
 * @param {Konva.Container} target
 * @param {object[]} layers from the back to the front
 * @param {{interactive?: boolean, onSelect?: Function, onBox?: Function, images?: Map<string, HTMLImageElement>}} [options]
 *   interactive layers can be picked and dragged; `images` holds the pictures
 *   the image layers are drawn from, by source
 * @returns {{nodes: Object<string, Konva.Node>, measured: Object<string, {width: number, height: number}>}}
 */
function drawLayers(
  target,
  layers,
  { interactive = false, onSelect, onBox, images = new Map() } = {}
) {
  const nodes = {};
  const measured = {};
  layers
    .filter((layer) => layer.visible)
    .forEach((layer) => {
      const picture = layer.type === 'image' ? images.get(layer.source) : null;
      if (layer.type === 'image' && !picture) return;
      let node;
      if (picture) node = imageNode(layer, picture);
      else if (SHAPES.includes(layer.type)) node = shapeNode(layer);
      else node = textNode(layer);
      if (layer.type === 'text') {
        measured[layer.id] = { width: node.width(), height: node.height() };
      }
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
    // every layer can be turned on its own, by the handle above it, which
    // holds the straight angles a little
    rotateEnabled: true,
    rotationSnaps: [0, 90, 180, 270],
    rotationSnapTolerance: 4,
    flipEnabled: false,
    borderStroke: OUTLINE,
    anchorStroke: '#555',
    anchorFill: '#fff',
    anchorSize: 12,
    enabledAnchors: SIDES,
    ignoreStroke: true,
    boundBoxFunc: (before, after) => (after.width < MIN_WIDTH ? before : after),
  });
  // the angle, over the middle of the layer, while it is being turned
  const angle = createAngleLabel(overlay);
  overlay.add(transformer);
  let id = null;
  let kind = 'text';

  transformer.on('transform', () => {
    const [node] = transformer.nodes();
    if (!node || transformer.getActiveAnchor() !== 'rotater') return;
    angle.show(node, node.rotation());
  });

  transformer.on('transformend', () => {
    angle.hide();
    const [node] = transformer.nodes();
    if (!node || !id) return;
    const scale = { x: node.scaleX(), y: node.scaleY() };
    const width = node.width() * scale.x;
    const height = node.height() * scale.y;
    // The middle of the node is the point it turns about, and stays where it
    // is whatever the handle did: the box is placed from it, turned or not
    const box = {
      x: node.x() - width / 2,
      y: node.y() - height / 2,
      width,
      rotation: node.rotation(),
    };
    // the scale is the size, and is given back to the session as such; a text
    // has no height of its own to give
    if (kind !== 'text') box.height = height;
    node.setAttrs({ scaleX: 1, scaleY: 1 });
    onBox(id, box);
  });

  return {
    // Puts the frame on the node drawn for a layer, or takes it away
    update(selectedId, layers, nodes) {
      const layer = layers.find((candidate) => candidate.id === selectedId);
      const node = layer && nodes[selectedId];
      id = node ? selectedId : null;
      kind = layer ? layer.type : 'text';
      angle.hide();
      transformer.nodes(node ? [node] : []);
      transformer.keepRatio(kind === 'image');
      transformer.enabledAnchors({ text: SIDES, image: CORNERS }[kind] || ALL);
    },
    destroy() {
      transformer.destroy();
      angle.destroy();
    },
  };
}

module.exports = { drawLayers, createSelection };
