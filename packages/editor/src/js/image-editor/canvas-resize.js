'use strict';

// The handles of a resize, drawn on the canvas (ADR 0033): a frame around the
// image that can be dragged by its corners, and by its sides too when the ratio
// is not kept. The image follows the handle as it goes; the session is told
// only once the handle is let go, so a drag is one step of the history and
// not a hundred. Konva again, so checked in the running app.

const Konva = require('konva');

const OUTLINE = '#ffffff';
const CORNERS = ['top-left', 'top-right', 'bottom-left', 'bottom-right'];
const ALL = [
  ...CORNERS,
  'top-center',
  'middle-left',
  'middle-right',
  'bottom-center',
];
// the smallest the handles let the image be dragged to, in screen px
const MIN_SCREEN_SIZE = 24;

/**
 * @param {Konva.Layer} overlay where the frame and its handles are drawn
 * @param {Konva.Layer} imageLayer the image, which follows the frame as it is dragged
 * @param {{onResize: (size: {width: number, height: number}) => void, onResizeEnd: (size: {width: number, height: number}) => void}} callbacks
 *   `onResize` is called as the handle is dragged, `onResizeEnd` when it is let go
 * @returns {{update: (mode: {active: boolean, locked: boolean}, frame: {width: number, height: number}) => void, destroy: () => void}}
 */
function createResizeHandles(overlay, imageLayer, { onResize, onResizeEnd }) {
  let nodes = null;
  // While the user holds a handle, the session's answers do not move the frame
  // under their hand
  let held = false;

  const sizeOf = ({ rect }) => ({
    width: rect.width() * rect.scaleX(),
    height: rect.height() * rect.scaleY(),
  });

  // The image is the frame's: it takes its position and its scale
  const followFrame = ({ rect }) =>
    imageLayer.setAttrs({
      x: rect.x(),
      y: rect.y(),
      scaleX: rect.scaleX(),
      scaleY: rect.scaleY(),
    });

  const releaseImage = () =>
    imageLayer.setAttrs({ x: 0, y: 0, scaleX: 1, scaleY: 1 });

  function build() {
    const rect = new Konva.Rect({
      stroke: OUTLINE,
      strokeWidth: 1,
      strokeScaleEnabled: false,
      // not grabbed itself: only its handles are
      listening: false,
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
      boundBoxFunc: (oldBox, newBox) =>
        newBox.width < MIN_SCREEN_SIZE || newBox.height < MIN_SCREEN_SIZE
          ? oldBox
          : newBox,
    });
    nodes = { rect, transformer };
    rect.on('transformstart', () => {
      held = true;
    });
    rect.on('transform', () => {
      followFrame(nodes);
      onResize(sizeOf(nodes));
    });
    rect.on('transformend', () => {
      held = false;
      const size = sizeOf(nodes);
      releaseImage();
      rect.setAttrs({
        scaleX: 1,
        scaleY: 1,
        width: size.width,
        height: size.height,
      });
      onResizeEnd(size);
    });
    overlay.add(rect, transformer);
  }

  function remove() {
    if (!nodes) return;
    nodes.transformer.destroy();
    nodes.rect.destroy();
    nodes = null;
    releaseImage();
  }

  return {
    // Shows the handles for the size the image has, or takes them away
    update({ active, locked }, frame) {
      if (!active) {
        remove();
        return;
      }
      if (!nodes) build();
      nodes.transformer.setAttrs({
        keepRatio: locked,
        enabledAnchors: locked ? CORNERS : ALL,
      });
      if (held) return;
      nodes.rect.setAttrs({
        x: 0,
        y: 0,
        width: frame.width,
        height: frame.height,
        scaleX: 1,
        scaleY: 1,
      });
      nodes.transformer.forceUpdate();
    },

    destroy: remove,
  };
}

module.exports = { createResizeHandles };
