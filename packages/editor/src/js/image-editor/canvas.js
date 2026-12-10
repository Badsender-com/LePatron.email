'use strict';

// The canvas of the image editor (ADR 0033): Konva, behind a few calls. The
// Vue component never touches Konva, and the model never draws; this is the
// only place the two meet. Jest has no canvas implementation, so the tests of
// the editor replace this module by a stub, and what it draws is checked in
// the running app.

const Konva = require('konva');
const { createCropOverlay } = require('./canvas-crop');
const { createResizeHandles } = require('./canvas-resize');
const { drawLayers, createSelection } = require('./canvas-layers');
const { createTiltHandle, keepMiddle } = require('./canvas-tilt');
const { ensureFonts } = require('./font-loader');
const { framePath } = require('./canvas-corners');

// Room kept around the image when it is shown at 100 %
const PADDING = 32;

// The image, drawn as the session says: the source taken to the saved image by
// the matrix of the session (see matrix.js), which is everything that was
// done to it, turned, mirrored, stretched and moved under the frame.
function drawImage(layer, image, state) {
  layer.add(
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
 * @param {object} options
 * @param {HTMLElement} options.container the element the canvas fills
 * @param {HTMLImageElement} options.image the loaded image to edit
 * @param {(rect: object) => void} [options.onCrop] called as the selection of a
 *   crop is moved or resized by hand
 * @param {(size: object) => void} [options.onResize] called as a handle of the
 *   resize is dragged
 * @param {(size: object) => void} [options.onResizeEnd] called when it is let go
 * @param {(id: string|null) => void} [options.onSelect] called when a layer is
 *   picked on the canvas, or the empty canvas is
 * @param {(id: string, box: object) => void} [options.onLayerBox] called when a
 *   layer was moved or given another width
 * @param {(degrees: number) => void} [options.onTilt] called as the handle that
 *   turns the base image is dragged, with the angle it is at
 * @param {(degrees: number) => void} [options.onTiltEnd] called when it is let go
 * @param {() => void} [options.onFontsLoaded] called when a font has come and
 *   the texts were drawn again with it
 * @returns {{
 *   render: (state: object, selectedId?: string|null) => void,
 *   measured: () => Object<string, {width: number, height: number}>,
 *   registerImage: (source: string, picture: HTMLImageElement) => void,
 *   setTiltMode: (active: boolean) => void,
 *   setResizeMode: (mode: {active: boolean, locked: boolean}) => void,
 *   setZoom: (factor: number) => void,
 *   toBlob: (output: object) => Promise<Blob>,
 *   destroy: () => void,
 * }}
 */
function createCanvas({
  container,
  image,
  onCrop = () => {},
  onResize = () => {},
  onResizeEnd = () => {},
  onSelect = () => {},
  onLayerBox = () => {},
  onFontsLoaded = () => {},
  onTilt = () => {},
  onTiltEnd = () => {},
}) {
  const stage = new Konva.Stage({
    container,
    width: container.clientWidth,
    height: container.clientHeight,
    // the image is moved by dragging the stage
    draggable: true,
  });
  const layer = new Konva.Layer();
  // above the image: the selection of a crop, and what it dims
  const overlay = new Konva.Layer();
  stage.add(layer, overlay);
  const crop = createCropOverlay(overlay, { onCrop });
  const handles = createResizeHandles(overlay, layer, {
    onResize,
    onResizeEnd,
  });
  const selection = createSelection(overlay, { onBox: onLayerBox });
  // turning the image keeps the middle of it where it is on the screen: the
  // saved area grows around it, and what is under the user's hand does not move
  let turning = false;
  const tiltHandle = createTiltHandle(overlay, {
    onTilt(degrees) {
      turning = true;
      onTilt(degrees);
    },
    onTiltEnd(degrees) {
      turning = false;
      onTiltEnd(degrees);
    },
  });
  let tiltMode = false;
  let resizeMode = { active: false, locked: true };
  let measured = {};
  let destroyed = false;
  // the pictures of the image layers, by source: a layer is data, a picture is not
  const images = new Map();
  // a click on the canvas itself, not on a layer, lets go of the layer
  stage.on('click tap', (event) => {
    if (event.target === stage) onSelect(null);
  });

  // what is shown, as the session last said
  let shown = {
    width: image.naturalWidth,
    height: image.naturalHeight,
    matrix: [1, 0, 0, 1, 0, 0],
  };
  let factor = 1;

  // What 100 % is: the whole image in the room there is, never enlarged past
  // its own pixels. The zoom the user sees is relative to it, so an image of
  // any size opens entirely visible.
  function fitScale() {
    const room = {
      width: Math.max(stage.width() - PADDING * 2, 1),
      height: Math.max(stage.height() - PADDING * 2, 1),
    };
    return Math.min(1, room.width / shown.width, room.height / shown.height);
  }

  function center() {
    const scale = fitScale() * factor;
    stage.scale({ x: scale, y: scale });
    stage.position({
      x: (stage.width() - shown.width * scale) / 2,
      y: (stage.height() - shown.height * scale) / 2,
    });
  }

  // The container changes size when the window does, and when the options of a
  // tool appear under the canvas and take some of its height: the stage follows,
  // and the image is shown again as fitted.
  function resize() {
    stage.size({
      width: container.clientWidth,
      height: container.clientHeight,
    });
    center();
  }
  const observer =
    typeof ResizeObserver === 'function' ? new ResizeObserver(resize) : null;
  if (observer) observer.observe(container);

  return {
    // Draws the image as the session says, with the selection of a crop if
    // there is one. The size can have changed (a quarter turn swaps it, a crop
    // makes it smaller), so the image is shown again as fitted.
    render(state, selectedId = null) {
      const before = shown;
      shown = state;
      // a font that is not there yet is drawn again once it has come
      ensureFonts(state.layers).then((fresh) => {
        if (fresh && !destroyed && shown === state) {
          this.render(state, selectedId);
          onFontsLoaded();
        }
      });
      layer.destroyChildren();
      // What a crop took away is still in the source: only the frame shows
      layer.clipFunc((context) =>
        framePath(context, state.width, state.height, state.base.corners)
      );
      drawImage(layer, image, state);
      // the layers can be picked and moved, but not while the image is being
      // cropped or resized, which are about the image
      const drawn = drawLayers(layer, state.layers, {
        interactive: !state.crop && !resizeMode.active && !tiltMode,
        images,
        onSelect,
        onBox: onLayerBox,
      });
      measured = drawn.measured;
      selection.update(
        state.crop || resizeMode.active || tiltMode ? null : selectedId,
        state.layers,
        drawn.nodes
      );
      crop.update(state.crop, state);
      handles.update(resizeMode, state);
      tiltHandle.update(
        { active: tiltMode, tilt: state.tilt, image: state.tiltFrom || state },
        state
      );
      if (turning) keepMiddle(stage, before, state);
      else center();
    },

    // What the texts came out as, which the session needs to follow them
    measured: () => measured,

    // Holds a picture for the image layers that name it as their source
    registerImage(source, picture) {
      images.set(source, picture);
    },

    // Shows the handle that turns the base image by dragging it
    setTiltMode(active) {
      tiltMode = active;
      tiltHandle.update(
        { active, tilt: shown.tilt || 0, image: shown.tiltFrom || shown },
        shown
      );
    },

    // Shows handles on the image to resize it by dragging, and which ones
    setResizeMode(mode) {
      resizeMode = mode;
      handles.update(mode, shown);
    },

    // Zooms around the middle of what is shown, not around the image's corner
    setZoom(next) {
      const before = stage.scaleX();
      const middle = { x: stage.width() / 2, y: stage.height() / 2 };
      const point = {
        x: (middle.x - stage.x()) / before,
        y: (middle.y - stage.y()) / before,
      };
      factor = next;
      const scale = fitScale() * factor;
      stage.scale({ x: scale, y: scale });
      stage.position({
        x: middle.x - point.x * scale,
        y: middle.y - point.y * scale,
      });
    },

    // Draws the image again, on a stage of its own at its saved size and at
    // scale 1, so that neither the zoom nor the position being shown, nor the
    // selection of a crop, reaches the file.
    async toBlob(output) {
      // the fonts first: a text saved in another font is a text lost
      await ensureFonts(output.layers);
      const { width, height, mimeType, quality } = output;
      const offscreen = new Konva.Stage({
        container: document.createElement('div'),
        width,
        height,
      });
      const outputLayer = new Konva.Layer();
      offscreen.add(outputLayer);
      // the corners the base image was rounded to are left transparent
      outputLayer.clipFunc((context) =>
        framePath(context, width, height, output.base.corners)
      );
      drawImage(outputLayer, image, output);
      drawLayers(outputLayer, output.layers, { images });

      return new Promise((resolve, reject) => {
        offscreen.toBlob({
          mimeType,
          quality,
          pixelRatio: 1,
          callback: (blob) => {
            offscreen.destroy();
            if (blob) resolve(blob);
            else reject(new Error('the canvas produced no image'));
          },
        });
      });
    },

    destroy() {
      destroyed = true;
      if (observer) observer.disconnect();
      crop.destroy();
      selection.destroy();
      tiltHandle.destroy();
      handles.destroy();
      stage.destroy();
    },
  };
}

module.exports = { createCanvas };
