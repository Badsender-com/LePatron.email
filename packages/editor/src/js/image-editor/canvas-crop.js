'use strict';

// The selection of a crop, drawn on the canvas (ADR 0033): a rectangle that
// can be moved and resized, with what lies outside it dimmed. It draws what
// the session says and tells the editor when the user moves it; the session
// decides what the rectangle can be (in its ratio, holding some of the image,
// and no larger than an image can be), and the canvas then draws that. It can go
// past the image, to take in what is empty, so the image is outlined, and what
// is outside the rectangle is dimmed as far as can be seen. Konva again, so
// checked in the running app.

const Konva = require('konva');
const { reach, ceiling } = require('./crop');

const DIM = 'rgba(0, 0, 0, 0.5)';
const OUTLINE = '#ffffff';
// a corner handle of a ratio crop; a free crop has the sides too
const CORNERS = ['top-left', 'top-right', 'bottom-left', 'bottom-right'];
const ALL = [
  ...CORNERS,
  'top-center',
  'middle-left',
  'middle-right',
  'bottom-center',
];

const clamp = (value, min, max) => Math.min(Math.max(value, min), max);
// further than anyone can see, in px of the image: what the dimming reaches to
const FAR = 20000;

/**
 * @param {Konva.Layer} layer where the selection is drawn, above the image
 * @param {{onCrop: (rect: {x: number, y: number, width: number, height: number}) => void}} callbacks
 *   `onCrop` is called as the user moves or resizes the selection
 * @returns {{update: (selection: object|null, frame: {width: number, height: number}) => void, destroy: () => void}}
 */
function createCropOverlay(layer, { onCrop }) {
  let nodes = null;
  // While the user holds the selection, the session's answers do not move it
  // under their hand: it is drawn from the session again when they let go
  let held = false;
  let frame = { width: 0, height: 0 };

  const rectOf = () => {
    const { rect } = nodes;
    return {
      x: rect.x(),
      y: rect.y(),
      width: rect.width() * rect.scaleX(),
      height: rect.height() * rect.scaleY(),
    };
  };

  // The four bands around the selection, which is what dims the outside
  function layoutDim({ x, y, width, height }) {
    const [top, bottom, left, right] = nodes.dim;
    top.setAttrs({ x: -FAR, y: -FAR, width: 2 * FAR, height: FAR + y });
    bottom.setAttrs({ x: -FAR, y: y + height, width: 2 * FAR, height: FAR });
    left.setAttrs({ x: -FAR, y, width: FAR + x, height });
    right.setAttrs({ x: x + width, y, width: FAR, height });
    layoutThirds({ x, y, width, height });
  }

  // The rule of thirds: two lines each way, a guide to frame what is kept
  function layoutThirds({ x, y, width, height }) {
    const [v1, v2, h1, h2] = nodes.thirds;
    v1.points([x + width / 3, y, x + width / 3, y + height]);
    v2.points([x + (2 * width) / 3, y, x + (2 * width) / 3, y + height]);
    h1.points([x, y + height / 3, x + width, y + height / 3]);
    h2.points([x, y + (2 * height) / 3, x + width, y + (2 * height) / 3]);
  }

  // A rectangle held by the user: the scale a handle puts on it becomes its
  // size, which an image can be, and it keeps a pixel of the image
  function keepInReach() {
    const { rect } = nodes;
    const box = rectOf();
    const most = ceiling(frame);
    const width = clamp(box.width, 1, most.width);
    const height = clamp(box.height, 1, most.height);
    const room = reach(frame, { width, height });
    rect.setAttrs({
      x: clamp(box.x, ...room.x),
      y: clamp(box.y, ...room.y),
      width,
      height,
      scaleX: 1,
      scaleY: 1,
    });
  }

  function onMove() {
    // a rectangle that is dragged keeps its size, and a pixel of the image
    keepInReach();
    layoutDim(rectOf());
    onCrop(rectOf());
  }

  function onResize() {
    keepInReach();
    layoutDim(rectOf());
    onCrop(rectOf());
  }

  function build() {
    const dim = [0, 1, 2, 3].map(
      () => new Konva.Rect({ fill: DIM, listening: false })
    );
    const thirds = [0, 1, 2, 3].map(
      () =>
        new Konva.Line({
          points: [0, 0, 0, 0],
          stroke: 'rgba(255, 255, 255, 0.55)',
          strokeWidth: 1,
          strokeScaleEnabled: false,
          listening: false,
        })
    );
    const rect = new Konva.Rect({
      // a fill is what lets the inside of the rectangle be grabbed
      fill: 'rgba(255, 255, 255, 0.01)',
      stroke: OUTLINE,
      strokeWidth: 1,
      strokeScaleEnabled: false,
      draggable: true,
    });
    const transformer = new Konva.Transformer({
      nodes: [rect],
      rotateEnabled: false,
      flipEnabled: false,
      borderStroke: OUTLINE,
      anchorStroke: '#555',
      anchorFill: '#fff',
      anchorSize: 12,
      ignoreStroke: true,
    });
    rect.on('dragstart transformstart', () => {
      held = true;
    });
    rect.on('dragmove', onMove);
    rect.on('transform', onResize);
    rect.on('dragend transformend', () => {
      held = false;
      onCrop(rectOf());
    });
    // where the image is, which the selection can go past
    const image = new Konva.Rect({
      stroke: OUTLINE,
      dash: [6, 4],
      strokeWidth: 1,
      strokeScaleEnabled: false,
      listening: false,
    });
    layer.add(...dim, image, ...thirds, rect, transformer);
    nodes = { dim, image, thirds, rect, transformer };
  }

  return {
    // Draws the selection the session has, or takes it away
    update(selection, size) {
      frame = size;
      if (!selection) {
        if (nodes) {
          nodes.dim.forEach((band) => band.destroy());
          nodes.thirds.forEach((line) => line.destroy());
          nodes.image.destroy();
          nodes.transformer.destroy();
          nodes.rect.destroy();
          nodes = null;
        }
        return;
      }
      if (!nodes) build();
      nodes.transformer.setAttrs({
        keepRatio: selection.ratio !== 'free',
        enabledAnchors: selection.ratio === 'free' ? ALL : CORNERS,
      });
      nodes.image.setAttrs({ width: frame.width, height: frame.height });
      if (held) return;
      nodes.rect.setAttrs({
        x: selection.x,
        y: selection.y,
        width: selection.width,
        height: selection.height,
        scaleX: 1,
        scaleY: 1,
      });
      nodes.transformer.forceUpdate();
      layoutDim(selection);
    },

    destroy() {
      this.update(null, frame);
    },
  };
}

module.exports = { createCropOverlay };
