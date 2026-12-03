'use strict';

// The selection of a crop, drawn on the canvas (ADR 0033): a rectangle that
// can be moved and resized, with what lies outside it dimmed. It draws what
// the session says and tells the editor when the user moves it; the session
// decides what the rectangle can be (inside the image, in its ratio), and the
// canvas then draws that. Konva again, so checked in the running app.

const Konva = require('konva');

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
    top.setAttrs({ x: 0, y: 0, width: frame.width, height: y });
    bottom.setAttrs({
      x: 0,
      y: y + height,
      width: frame.width,
      height: frame.height - y - height,
    });
    left.setAttrs({ x: 0, y, width: x, height });
    right.setAttrs({
      x: x + width,
      y,
      width: frame.width - x - width,
      height,
    });
  }

  // A rectangle held by the user: the scale a handle puts on it becomes its
  // size, and it is kept inside the frame
  function keepInFrame() {
    const { rect } = nodes;
    const box = rectOf();
    const left = clamp(box.x, 0, frame.width);
    const top = clamp(box.y, 0, frame.height);
    const right = clamp(box.x + box.width, 0, frame.width);
    const bottom = clamp(box.y + box.height, 0, frame.height);
    rect.setAttrs({
      x: left,
      y: top,
      width: right - left,
      height: bottom - top,
      scaleX: 1,
      scaleY: 1,
    });
  }

  function onMove() {
    // a rectangle that is dragged keeps its size and is slid inside the frame
    const { rect } = nodes;
    const box = rectOf();
    rect.setAttrs({
      x: clamp(box.x, 0, Math.max(frame.width - box.width, 0)),
      y: clamp(box.y, 0, Math.max(frame.height - box.height, 0)),
    });
    layoutDim(rectOf());
    onCrop(rectOf());
  }

  function onResize() {
    keepInFrame();
    layoutDim(rectOf());
    onCrop(rectOf());
  }

  function build() {
    const dim = [0, 1, 2, 3].map(
      () => new Konva.Rect({ fill: DIM, listening: false })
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
    layer.add(...dim, rect, transformer);
    nodes = { dim, rect, transformer };
  }

  return {
    // Draws the selection the session has, or takes it away
    update(selection, size) {
      frame = size;
      if (!selection) {
        if (nodes) {
          nodes.dim.forEach((band) => band.destroy());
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
