'use strict';

// The canvas of the image editor (ADR 0033): Konva, behind four calls. The
// Vue component never touches Konva, and the model never draws; this is the
// only place the two meet. Jest has no canvas implementation, so the tests of
// the editor replace this module by a stub, and what it draws is checked in
// the running app.

const Konva = require('konva');

// Room kept around the image when it is shown at 100 %
const PADDING = 32;

/**
 * @param {object} options
 * @param {HTMLElement} options.container the element the canvas fills
 * @param {HTMLImageElement} options.image the loaded image to edit
 * @returns {{
 *   setZoom: (factor: number) => void,
 *   resize: () => void,
 *   toBlob: (output: {width: number, height: number, mimeType: string, quality?: number}) => Promise<Blob>,
 *   destroy: () => void,
 * }}
 */
function createCanvas({ container, image }) {
  const width = image.naturalWidth;
  const height = image.naturalHeight;

  const stage = new Konva.Stage({
    container,
    width: container.clientWidth,
    height: container.clientHeight,
    // the image is moved by dragging the stage
    draggable: true,
  });
  const layer = new Konva.Layer();
  layer.add(new Konva.Image({ image, width, height }));
  stage.add(layer);

  let factor = 1;

  // What 100 % is: the whole image in the room there is, never enlarged past
  // its own pixels. The zoom the user sees is relative to it, so an image of
  // any size opens entirely visible.
  function fitScale() {
    const room = {
      width: Math.max(stage.width() - PADDING * 2, 1),
      height: Math.max(stage.height() - PADDING * 2, 1),
    };
    return Math.min(1, room.width / width, room.height / height);
  }

  function center() {
    const scale = fitScale() * factor;
    stage.scale({ x: scale, y: scale });
    stage.position({
      x: (stage.width() - width * scale) / 2,
      y: (stage.height() - height * scale) / 2,
    });
  }

  center();

  return {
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

    // The container changed size: the image is shown again as fitted
    resize() {
      stage.size({
        width: container.clientWidth,
        height: container.clientHeight,
      });
      center();
    },

    // Draws the image again, on a stage of its own at its saved size and at
    // scale 1, so that neither the zoom nor the position being shown reaches
    // the file.
    toBlob({ width: outputWidth, height: outputHeight, mimeType, quality }) {
      const offscreen = new Konva.Stage({
        container: document.createElement('div'),
        width: outputWidth,
        height: outputHeight,
      });
      const outputLayer = new Konva.Layer();
      outputLayer.add(
        new Konva.Image({ image, width: outputWidth, height: outputHeight })
      );
      offscreen.add(outputLayer);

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
      stage.destroy();
    },
  };
}

module.exports = { createCanvas };
