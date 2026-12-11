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
const { shadowAttrs } = require('./canvas-shadow');

const OUTLINE = '#ffffff';
// two clicks on a layer this close, in ms, are a double click
const DOUBLE_CLICK = 450;
// the last layer clicked, which outlives the drawing of the layers
let lastClick = { id: null, time: 0 };
// those of a picture: the corners, which keep its proportions
const CORNERS = ['top-left', 'top-right', 'bottom-left', 'bottom-right'];
// those of a shape, which is stretched as the user pleases
const ALL = [...CORNERS, 'top-center', 'middle-left', 'middle-right', 'bottom-center'];
const { SHAPE_TYPES: SHAPES, pointsOf } = require('./shape-geometry');
const MIN_WIDTH = 20;
const MIN_HEIGHT = 12;

// The outline of a text or a shape, which is none when it has no width
const strokeAttrs = (stroke) =>
  stroke && stroke.width > 0
    ? { stroke: stroke.color, strokeWidth: stroke.width }
    : { strokeWidth: 0 };

const fontStyle = ({ bold, italic }) =>
  [italic ? 'italic' : '', bold ? 'bold' : ''].filter(Boolean).join(' ') ||
  'normal';

// A text is drawn from its top-left corner, not from its middle like the rest:
// when a handle makes its box larger it is the box that grows, and the words
// keep their shape. It is turned about its middle all the same, which is where
// the corner has to be put for that.
function placeText(node, centre, degrees) {
  const width = node.width();
  const height = node.height();
  const radians = (degrees * Math.PI) / 180;
  const cos = Math.cos(radians);
  const sin = Math.sin(radians);
  node.setAttrs({
    offsetX: 0,
    offsetY: 0,
    rotation: degrees,
    x: centre.x - (width / 2) * cos + (height / 2) * sin,
    y: centre.y - (width / 2) * sin - (height / 2) * cos,
  });
}

// Where the middle of a text is, whatever it is turned by
function centreOfText(node) {
  const radians = (node.rotation() * Math.PI) / 180;
  const cos = Math.cos(radians);
  const sin = Math.sin(radians);
  const width = node.width();
  const height = node.height();
  return {
    x: node.x() + (width / 2) * cos - (height / 2) * sin,
    y: node.y() + (width / 2) * sin + (height / 2) * cos,
  };
}

// One text, in its box when it has one, turned about its middle
function textNode(layer) {
  const node = new Konva.Text({
    text: layer.text,
    fontSize: layer.fontSize,
    fontFamily: layer.fontFamily,
    fontStyle: fontStyle(layer),
    fill: layer.color,
    align: layer.align,
    verticalAlign: layer.verticalAlign,
    lineHeight: layer.lineHeight || LINE_HEIGHT,
    letterSpacing: layer.letterSpacing || 0,
    textDecoration: layer.underline ? 'underline' : '',
    // the outline is drawn behind the letters, so that it does not thin them
    fillAfterStrokeEnabled: true,
    lineJoin: 'round',
    ...strokeAttrs(layer.stroke),
    ...(layer.width != null ? { width: layer.width } : {}),
    ...(layer.height != null ? { height: layer.height } : {}),
    wrap: layer.wrap ? 'word' : 'none',
    ...shadowAttrs(layer.shadow),
  });
  placeText(
    node,
    { x: layer.x + node.width() / 2, y: layer.y + node.height() / 2 },
    layer.rotation
  );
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
    ...shadowAttrs(layer.shadow),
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
    ...strokeAttrs(layer.stroke),
    ...shadowAttrs(layer.shadow),
    offsetX: width / 2,
    offsetY: height / 2,
    x: layer.x + width / 2,
    y: layer.y + height / 2,
    rotation: layer.rotation,
  };
  if (layer.type === 'rectangle') {
    return new Konva.Rect({ ...box, cornerRadius: radiiOf(layer.corners) });
  }
  const points = pointsOf(layer.type, width, height, layer.points);
  // Drawn as a shape of the size of the layer, not as a line: a line measures
  // itself by its points, which do not reach the sides of the box for most
  // stars, and the layer would shrink each time its handles are let go
  if (points) {
    return new Konva.Shape({
      ...box,
      sceneFunc(context, shape) {
        context.beginPath();
        context.moveTo(points[0], points[1]);
        for (let i = 2; i < points.length; i += 2) {
          context.lineTo(points[i], points[i + 1]);
        }
        context.closePath();
        context.fillStrokeShape(shape);
      },
    });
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
  {
    interactive = false,
    onSelect,
    onBox,
    onEditText = () => {},
    images = new Map(),
  } = {}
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
      node.opacity(layer.opacity == null ? 1 : layer.opacity);
      if (layer.type === 'text') {
        measured[layer.id] = { width: node.width(), height: node.height() };
      }
      // a locked layer is not under the pointer: what is behind it can be reached
      if (interactive && layer.locked) node.listening(false);
      if (interactive && !layer.locked) {
        node.setAttrs({ draggable: true });
        // Not on `dragstart`: picking redraws, and a node that is redrawn
        // is a node that is no longer held. A drag picks the layer when it
        // ends, through `onBox`.
        // shift, or ctrl or cmd, adds the layer to what is picked
        node.on('click tap', (event) => {
          const e = event.evt || {};
          const extend = Boolean(e.shiftKey || e.ctrlKey || e.metaKey);
          // A double click on a text is the way to its words. Konva's own
          // needs both clicks on the same node, and picking a layer draws them
          // again, so the clicks are told apart here, by the layer they are on.
          const now = Date.now();
          const again =
            lastClick.id === layer.id && now - lastClick.time < DOUBLE_CLICK;
          lastClick = { id: layer.id, time: again ? 0 : now };
          if (again && layer.type === 'text' && !extend) {
            onEditText(layer.id);
            return;
          }
          onSelect(layer.id, extend);
        });
        node.on('dragend', () => {
          if (layer.type === 'text') {
            const centre = centreOfText(node);
            onBox(layer.id, {
              x: centre.x - node.width() / 2,
              y: centre.y - node.height() / 2,
            });
            return;
          }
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
 * The frame and handles of the selected layer, and the handle that turns it.
 * A picture or a shape is stretched by its handles; a text is not: they give
 * it a box, in which its words wrap and are aligned.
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
    enabledAnchors: ALL,
    ignoreStroke: true,
    boundBoxFunc: (before, after) => (after.width < MIN_WIDTH ? before : after),
  });
  // The other layers of a selection of several: framed, with no handle, since
  // what is done to them is done from the panel or with the arrow keys
  const others = new Konva.Transformer({
    resizeEnabled: false,
    rotateEnabled: false,
    flipEnabled: false,
    borderStroke: OUTLINE,
    borderDash: [4, 3],
    ignoreStroke: true,
    listening: false,
  });
  overlay.add(others);
  // the angle, over the middle of the layer, while it is being turned
  const angle = createAngleLabel(overlay);
  overlay.add(transformer);
  let id = null;
  let kind = 'text';

  // Which sides of a text box a handle moved: only those are given to the
  // session, so that a box with no height of its own does not get one by the
  // handle of its width
  let moved = { width: false, height: false };

  transformer.on('transformstart', () => {
    moved = { width: false, height: false };
  });

  transformer.on('transform', () => {
    const [node] = transformer.nodes();
    if (!node) return;
    if (transformer.getActiveAnchor() === 'rotater') {
      angle.show(node, node.rotation());
      return;
    }
    if (kind !== 'text') return;
    // A text is not stretched: what a handle does to its scale is made its box
    // at once, so that the words keep their shape and wrap in the room given
    const scale = { x: node.scaleX(), y: node.scaleY() };
    if (Math.abs(scale.x - 1) > 1e-6) {
      moved.width = true;
      node.setAttrs({ width: Math.max(node.width() * scale.x, MIN_WIDTH), scaleX: 1 });
    }
    if (Math.abs(scale.y - 1) > 1e-6) {
      moved.height = true;
      node.setAttrs({ height: Math.max(node.height() * scale.y, MIN_HEIGHT), scaleY: 1 });
    }
  });

  transformer.on('transformend', () => {
    angle.hide();
    const [node] = transformer.nodes();
    if (!node || !id) return;
    if (kind === 'text') {
      // the box is placed from its middle, which is what the node turns about
      const centre = centreOfText(node);
      const box = {
        x: centre.x - node.width() / 2,
        y: centre.y - node.height() / 2,
        rotation: node.rotation(),
      };
      if (moved.width) box.width = node.width();
      if (moved.height) box.height = node.height();
      onBox(id, box);
      return;
    }
    const scale = { x: node.scaleX(), y: node.scaleY() };
    const width = node.width() * scale.x;
    const height = node.height() * scale.y;
    // The middle of the node is the point it turns about, and stays where it
    // is whatever the handle did: the box is placed from it, turned or not
    node.setAttrs({ scaleX: 1, scaleY: 1 });
    onBox(id, {
      x: node.x() - width / 2,
      y: node.y() - height / 2,
      width,
      height,
      rotation: node.rotation(),
    });
  });

  return {
    // Puts the frame on the node drawn for a layer, or takes it away
    update(selectedId, layers, nodes, alsoIds = []) {
      others.nodes(alsoIds.map((other) => nodes[other]).filter(Boolean));
      const layer = layers.find((candidate) => candidate.id === selectedId);
      const node = layer && nodes[selectedId];
      id = node ? selectedId : null;
      kind = layer ? layer.type : 'text';
      angle.hide();
      transformer.nodes(node ? [node] : []);
      transformer.keepRatio(kind === 'image');
      transformer.enabledAnchors({ image: CORNERS }[kind] || ALL);
    },
    destroy() {
      others.destroy();
      transformer.destroy();
      angle.destroy();
    },
  };
}

module.exports = { drawLayers, createSelection };
