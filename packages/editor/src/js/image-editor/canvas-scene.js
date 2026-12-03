'use strict';

// What the image is, drawn as the session says (ADR 0033): the colour behind
// it, then the base image with the corners it was rounded to, and the layers
// over it. One place for the screen and for the file, so that what is shown is
// what is saved. Konva again, so checked in the running app.

const Konva = require('konva');
const { drawLayers } = require('./canvas-layers');
const { framePath } = require('./canvas-corners');
const shadow = require('./shadow');
const adjust = require('./adjust');

// The shadow of what is drawn, as Konva takes it
const shadowAttrs = (given) =>
  given
    ? {
        shadowColor: given.color,
        shadowBlur: given.blur,
        shadowOffsetX: given.offsetX,
        shadowOffsetY: given.offsetY,
        shadowOpacity: 1,
      }
    : {};

// The base image painted on a 2D context: the source taken to the saved image by
// the matrix of the session (see matrix.js), which is everything that was done
// to it, turned, mirrored, stretched and moved under the frame, with the corners
// it was rounded to.
function paintImage(context, image, { width, height, matrix, base }) {
  context.save();
  framePath(context, width, height, base.corners);
  context.clip();
  context.transform(...matrix);
  context.drawImage(image, 0, 0);
  context.restore();
}

// The base image. It carries its own shadow, which falls outside the frame. A
// clip cuts what is drawn through it, a shadow too, and Konva puts a shadow only
// on what it fills or strokes: so the image is painted, clipped, on a canvas of
// its own, and that canvas is drawn with the shadow, which nothing clips. Its
// pixels are the ones the adjustments are made on, which is why they pass
// through that canvas too.
function drawImage(parent, image, state) {
  parent.add(
    new Konva.Shape({
      listening: false,
      ...shadowAttrs(state.base.shadow),
      sceneFunc(context, shape) {
        const adjusted = !adjust.isNeutral(state.adjustments);
        if (!state.base.shadow && !adjusted) {
          paintImage(context, image, state);
          return;
        }
        const native = context._context;
        const { a, b } = native.getTransform();
        const scale = Math.hypot(a, b) || 1;
        const own = document.createElement('canvas');
        own.width = Math.max(Math.ceil(state.width * scale), 1);
        own.height = Math.max(Math.ceil(state.height * scale), 1);
        const ownContext = own.getContext('2d');
        ownContext.scale(own.width / state.width, own.height / state.height);
        paintImage(ownContext, image, state);
        if (adjusted) {
          const pixels = ownContext.getImageData(0, 0, own.width, own.height);
          adjust.apply(pixels.data, state.adjustments);
          ownContext.putImageData(pixels, 0, 0);
        }
        context.save();
        if (state.base.shadow) context._applyShadow(shape);
        native.drawImage(own, 0, 0, state.width, state.height);
        context.restore();
      },
    })
  );
}

/**
 * The area that is shown and saved: the image, and the room the shadow of the
 * base image takes past it. In the coordinates of the image.
 * @param {{width: number, height: number, base: {shadow: object|null}}} state
 * @returns {{x: number, y: number, width: number, height: number}}
 */
function extentOf(state) {
  const room = shadow.margin(state.base.shadow);
  return {
    x: -room.left,
    y: -room.top,
    width: state.frame ? state.frame.width + room.left + room.right : state.width + room.left + room.right,
    height: state.frame ? state.frame.height + room.top + room.bottom : state.height + room.top + room.bottom,
  };
}

/**
 * Draws the whole image into a Konva container.
 * @param {Konva.Container} target
 * @param {object} state what the session says, or its output (whose `frame` is the image inside the saved area)
 * @param {{image: HTMLImageElement, images: Map<string, HTMLImageElement>, interactive?: boolean, onSelect?: Function, onBox?: Function}} options
 * @returns {{nodes: object, measured: object}} what drawLayers answers
 */
function drawScene(target, state, { image, ...layerOptions }) {
  const area = extentOf(state);
  const { width, height } = state.frame || state;
  // The background fills the whole saved area, the corners the base image was
  // rounded to and the room of its shadow included: it is not under the clip of
  // the image
  if (state.background) {
    target.add(
      new Konva.Rect({ ...area, fill: state.background, listening: false })
    );
  }
  drawImage(target, image, { ...state, width, height });
  // What the layers carry past the frame is cut, their shadows too
  const content = new Konva.Group({
    clipFunc: (context) => framePath(context, width, height, state.base.corners),
  });
  target.add(content);
  return drawLayers(content, state.layers, layerOptions);
}

module.exports = { drawScene, extentOf };
