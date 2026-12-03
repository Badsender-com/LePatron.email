'use strict';

// What the image is, drawn as the session says (ADR 0033): the colour behind
// it, then the base image with the corners it was rounded to, and the layers
// over it. One place for the screen and for the file, so that what is shown is
// what is saved. Konva again, so checked in the running app.

const Konva = require('konva');
const { drawLayers } = require('./canvas-layers');
const { framePath } = require('./canvas-corners');

// The image, drawn as the session says: the source taken to the saved image by
// the matrix of the session (see matrix.js), which is everything that was
// done to it, turned, mirrored, stretched and moved under the frame.
function drawImage(parent, image, state) {
  parent.add(
    new Konva.Shape({
      listening: false,
      sceneFunc(context) {
        context.save();
        context.transform(...state.matrix);
        context.drawImage(image, 0, 0);
        context.restore();
      },
    })
  );
}

/**
 * Draws the whole image into a Konva container.
 * @param {Konva.Container} target
 * @param {object} state what the session says (or its output)
 * @param {{image: HTMLImageElement, images: Map<string, HTMLImageElement>, interactive?: boolean, onSelect?: Function, onBox?: Function}} options
 * @returns {{nodes: object, measured: object}} what drawLayers answers
 */
function drawScene(target, state, { image, ...layerOptions }) {
  const { width, height } = state;
  // The background fills the whole saved area, the corners the base image was
  // rounded to included: it is not under the clip of the image
  if (state.background) {
    target.add(
      new Konva.Rect({
        width,
        height,
        fill: state.background,
        listening: false,
      })
    );
  }
  const content = new Konva.Group({
    clipFunc: (context) => framePath(context, width, height, state.base.corners),
  });
  target.add(content);
  drawImage(content, image, state);
  return drawLayers(content, state.layers, layerOptions);
}

module.exports = { drawScene };
