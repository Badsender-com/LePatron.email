'use strict';

// The handle that turns the base image, drawn on the canvas (ADR 0033): the
// outline of the image, with one handle above it to turn it by, which holds the
// straight angles a little, and the angle shown while it turns. The image
// follows the handle as it goes, one angle after the other, through `onTilt`;
// `onTiltEnd` says it was let go. The session decides the saved area and the
// canvas draws it. Konva again, so checked in the running app.

const Konva = require('konva');
const { createAngleLabel } = require('./canvas-angle');

const OUTLINE = '#ffffff';

/**
 * @param {Konva.Layer} overlay where the outline and its handle are drawn
 * @param {{onTilt: (degrees: number) => void, onTiltEnd: (degrees: number) => void}} callbacks
 * @returns {{update: (mode: {active: boolean, tilt: number, image: {width: number, height: number}}, frame: {width: number, height: number}) => void, destroy: () => void}}
 */
function createTiltHandle(overlay, { onTilt, onTiltEnd }) {
  const label = createAngleLabel(overlay);
  let nodes = null;
  // While the user holds the handle, the node is the one they turn: it is
  // moved to where the saved area now has its middle, and kept at the angle it
  // is at, not put back to the one the session rounded it to
  let held = false;

  // The outline is the image as it was before it was turned, turned about its
  // middle, which is the middle of the saved area
  function place(tilt, image, frame) {
    nodes.rect.setAttrs({
      width: image.width,
      height: image.height,
      offsetX: image.width / 2,
      offsetY: image.height / 2,
      x: frame.width / 2,
      y: frame.height / 2,
    });
    if (!held) nodes.rect.rotation(tilt);
    nodes.transformer.forceUpdate();
  }

  function build() {
    const rect = new Konva.Rect({
      stroke: OUTLINE,
      strokeWidth: 2,
      strokeScaleEnabled: false,
      // not grabbed itself: only its handle is
      listening: false,
    });
    const transformer = new Konva.Transformer({
      nodes: [rect],
      rotateEnabled: true,
      rotationSnaps: [0, 90, 180, 270],
      rotationSnapTolerance: 4,
      enabledAnchors: [],
      flipEnabled: false,
      // dark and dashed over the white one of the outline: seen on any image
      borderStroke: '#1f2937',
      borderDash: [5, 4],
      anchorStroke: '#555',
      anchorFill: '#fff',
      anchorSize: 14,
      rotateAnchorOffset: 32,
      ignoreStroke: true,
    });
    nodes = { rect, transformer };
    transformer.on('transformstart', () => {
      held = true;
    });
    transformer.on('transform', () => {
      label.show(rect, rect.rotation());
      onTilt(rect.rotation());
    });
    transformer.on('transformend', () => {
      held = false;
      label.hide();
      onTiltEnd(rect.rotation());
    });
    overlay.add(rect, transformer);
  }

  function remove() {
    if (!nodes) return;
    nodes.transformer.destroy();
    nodes.rect.destroy();
    nodes = null;
    held = false;
    label.hide();
  }

  return {
    // Shows the handle for the angle the image has, or takes it away
    update({ active, tilt, image }, frame) {
      if (!active) {
        remove();
        return;
      }
      if (!nodes) build();
      place(tilt, image, frame);
    },
    destroy() {
      remove();
      label.destroy();
    },
  };
}

/**
 * Moves the stage so that the middle of the saved area stays where it was on
 * the screen while the area grows or shrinks around it, as the image turns.
 * @param {Konva.Stage} stage
 * @param {{width: number, height: number}} before the saved area it was
 * @param {{width: number, height: number}} after the saved area it is
 */
function keepMiddle(stage, before, after) {
  const scale = stage.scaleX();
  stage.position({
    x: stage.x() + ((before.width - after.width) / 2) * scale,
    y: stage.y() + ((before.height - after.height) / 2) * scale,
  });
}

module.exports = { createTiltHandle, keepMiddle };
