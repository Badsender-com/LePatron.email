'use strict';

// The canvas of the image editor (ADR 0033): Konva, behind a few calls. The
// Vue component never touches Konva, and the model never draws; this is the
// only place the two meet. Jest has no canvas implementation, so the tests of
// the editor replace this module by a stub, and what it draws is checked in
// the running app.

const Konva = require('konva');

// Room kept around the image when it is shown at 100 %
const PADDING = 32;

// The image, drawn as the session says: its source centred on the middle of a
// scene of `state.width` by `state.height`, turned, stretched to that size,
// then mirrored on the axes as they are seen. The stretch and the mirror are a
// group's, so they come after the rotation of the image inside it, and apply to
// the axes of the scene: a mirror on the image itself would follow its turn.
function drawImage(layer, image, state) {
  const { naturalWidth, naturalHeight } = image;
  // the source as it is turned: a quarter turn swaps its sides
  const turned = state.rotation % 180 !== 0;
  const turnedWidth = turned ? naturalHeight : naturalWidth;
  const turnedHeight = turned ? naturalWidth : naturalHeight;
  const group = new Konva.Group({
    x: state.width / 2,
    y: state.height / 2,
    scaleX: (state.width / turnedWidth) * (state.flipX ? -1 : 1),
    scaleY: (state.height / turnedHeight) * (state.flipY ? -1 : 1),
  });
  group.add(
    new Konva.Image({
      image,
      width: naturalWidth,
      height: naturalHeight,
      offsetX: naturalWidth / 2,
      offsetY: naturalHeight / 2,
      rotation: state.rotation,
    })
  );
  layer.add(group);
  return group;
}

/**
 * @param {object} options
 * @param {HTMLElement} options.container the element the canvas fills
 * @param {HTMLImageElement} options.image the loaded image to edit
 * @returns {{
 *   render: (state: {width: number, height: number, rotation: number, flipX: boolean, flipY: boolean}) => void,
 *   setZoom: (factor: number) => void,
 *   toBlob: (output: object) => Promise<Blob>,
 *   destroy: () => void,
 * }}
 */
function createCanvas({ container, image }) {
  const stage = new Konva.Stage({
    container,
    width: container.clientWidth,
    height: container.clientHeight,
    // the image is moved by dragging the stage
    draggable: true,
  });
  const layer = new Konva.Layer();
  stage.add(layer);

  // what is shown, as the session last said
  let shown = {
    width: image.naturalWidth,
    height: image.naturalHeight,
    rotation: 0,
    flipX: false,
    flipY: false,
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
    // Draws the image as the session says. The size can have changed (a
    // quarter turn swaps it), so the image is shown again as fitted.
    render(state) {
      shown = state;
      layer.destroyChildren();
      drawImage(layer, image, state);
      center();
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
    // scale 1, so that neither the zoom nor the position being shown reaches
    // the file.
    toBlob(output) {
      const { width, height, mimeType, quality } = output;
      const offscreen = new Konva.Stage({
        container: document.createElement('div'),
        width,
        height,
      });
      const outputLayer = new Konva.Layer();
      offscreen.add(outputLayer);
      drawImage(outputLayer, image, output);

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
      if (observer) observer.disconnect();
      stage.destroy();
    },
  };
}

module.exports = { createCanvas };
