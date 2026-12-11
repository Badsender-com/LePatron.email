'use strict';

const { isEditableImage } = require('../../../../shared/gallery/filter.js');
const { galleryActions } = require('./gallery-actions.js');
const { readStoredImage } = require('../vue/utils/apis');
const { GALLERY_REQUEST_TIMEOUT_MS } = require('./gallery-request.js');

// Where the image editor takes another picture from, besides the computer: the
// galleries (ADR 0033). The editor knows nothing of the Mosaico viewModel, so
// this is its one way in, handed over with the upload widget's options.
//
// What a user may pick is what they may already do with the same images: a
// gallery's pictures are offered when its edit action is (gallery-actions.js),
// since opening the editor on a stored image reads it the very same way.
// Nothing here widens that, and the server still answers each read.

const TYPES = ['mailing', 'template'];

/**
 * @param {Object} vm the editor view-model
 * @returns {{
 *   canPick: () => boolean,
 *   list: () => Promise<Array<{type: string, images: Array<{name: string, label: string, thumbnailUrl: string}>}>>,
 *   read: (name: string) => Promise<HTMLImageElement>,
 * }}
 */
function imageSourcesFor(vm) {
  // read again each time: the user can arrive after the editor is built
  const allowedTypes = () =>
    TYPES.filter((type) => galleryActions(vm, type).edit);

  return {
    canPick: () => allowedTypes().length > 0,

    /**
     * The pictures the user can pick from, by gallery. GIF and SVG are left out:
     * the editor flattens what it takes, and an animation would come back as a
     * still. A gallery that cannot be loaded rejects, which the loader has
     * already reported.
     */
    list() {
      return Promise.all(
        allowedTypes().map((type) =>
          vm.loadedGallery(type).then((files) => {
            if (!files) throw new Error(`the ${type} gallery did not load`);
            return {
              type,
              images: files.filter(isEditableImage).map((file) => ({
                name: file.name,
                label: file.label || file.name,
                thumbnailUrl: file.thumbnailUrl || file.url,
              })),
            };
          })
        )
      );
    },

    /**
     * The stored picture, loaded. Same origin, as the pencil on an image: the
     * stored file is served by this application, whatever the gallery list
     * carries as a display URL.
     */
    read(name) {
      const controller = new AbortController();
      const timer = setTimeout(
        () => controller.abort(),
        GALLERY_REQUEST_TIMEOUT_MS
      );
      return fetch(readStoredImage(name), {
        credentials: 'same-origin',
        signal: controller.signal,
      })
        .then((response) => {
          if (!response.ok) throw new Error(`HTTP ${response.status}`);
          return response.blob();
        })
        .finally(() => clearTimeout(timer))
        .then(loadImage);
    },
  };
}

/**
 * A picture from bytes: a blob from a stored file or a file of the computer.
 * @param {Blob} blob
 * @returns {Promise<HTMLImageElement>}
 */
function loadImage(blob) {
  return new Promise((resolve, reject) => {
    const url = URL.createObjectURL(blob);
    const image = new Image();
    image.onload = () => {
      URL.revokeObjectURL(url);
      resolve(image);
    };
    image.onerror = () => {
      URL.revokeObjectURL(url);
      reject(new Error('the file is not an image'));
    };
    image.src = url;
  });
}

module.exports = { imageSourcesFor, loadImage };
