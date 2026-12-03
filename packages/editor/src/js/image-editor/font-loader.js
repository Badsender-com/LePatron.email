'use strict';

// Loads the hosted fonts before a text is drawn with them (ADR 0033). A canvas
// draws with whatever the browser has when it is asked to, and measures the
// same way: a font that is still on its way is a text drawn in another font,
// and boxed to the wrong size. So the canvas asks here first, and draws again
// once a font has come.

const { faceFor } = require('./fonts');

// url → the promise of its face being loaded; once settled, the face is there
const requested = new Map();
const settled = new Set();

const canLoad = () =>
  typeof FontFace === 'function' &&
  typeof document !== 'undefined' &&
  Boolean(document.fonts);

function load(face) {
  if (!requested.has(face.url)) {
    const font = new FontFace(face.family, `url(${face.url})`, {
      weight: String(face.weight),
      style: face.style,
    });
    requested.set(
      face.url,
      font
        .load()
        .then((loaded) => {
          document.fonts.add(loaded);
        })
        .catch((error) => {
          // a text in the font of the system is better than no text
          console.error('[image editor] could not load a font', error);
        })
        .then(() => {
          settled.add(face.url);
        })
    );
  }
  return requested.get(face.url);
}

/**
 * Has the fonts the layers are drawn with loaded.
 * @param {object[]} layers
 * @returns {Promise<boolean>} whether a font came that was not there before,
 *   so that what was drawn has to be drawn again
 */
function ensureFonts(layers) {
  if (!canLoad()) return Promise.resolve(false);
  const faces = new Map();
  layers
    .filter((layer) => layer.visible && layer.type === 'text')
    .forEach((layer) => {
      const face = faceFor(layer.fontFamily, layer);
      if (face) faces.set(face.url, face);
    });
  const waiting = [...faces.values()].filter((face) => !settled.has(face.url));
  return Promise.all([...faces.values()].map(load)).then(() => waiting.length > 0);
}

module.exports = { ensureFonts };
