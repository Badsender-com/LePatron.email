'use strict';

/**
 * What an image must be to be uploaded, whatever the place it is dropped on:
 * an empty image block, an image already in a block, either gallery (#1896).
 */

// SVG is left out: Gmail does not show it.
const ACCEPTED_TYPES = /(\.|\/)(gif|jpe?g|png|webp)$/i;
// Over this, the image goes through with a warning.
const RECOMMENDED_BYTES = 1024 * 1024;
// Over this, it is refused: the limit of an image imported from a URL
// (MAX_IMAGE_BYTES of image.service.js).
const MAX_BYTES = 10 * 1024 * 1024;
// What the upload draws on a canvas, to resize it. A GIF drawn there loses its
// animation: it is never loaded.
const RESIZABLE_TYPES = /^image\/(jpeg|png)$/;

/**
 * The options of blueimp's process queue. `cropImage` opens the image editor in
 * place of the default queue; either way the format is checked before anything
 * opens the file, and the weight on the file that is sent.
 * @param {boolean} cropImage
 * @param {Object[]} defaultQueue blueimp's own, which ends by validating
 */
function processQueueFor(cropImage, defaultQueue) {
  const format = {
    action: 'validate',
    acceptFileTypes: '@acceptFileTypes',
  };
  const weight = { action: 'validate', maxFileSize: '@maxFileSize' };

  return cropImage
    ? [format, { action: 'cropImage' }, weight]
    : [format, ...defaultQueue];
}

/**
 * The weight in MB of a file over the recommended one, or `null`.
 * @param {number} bytes
 */
function heavyWeight(bytes) {
  if (!(bytes > RECOMMENDED_BYTES)) return null;
  // Rounded up, so that a file just over the limit does not read as « 1 MB ».
  return Math.ceil((bytes / RECOMMENDED_BYTES) * 10) / 10;
}

module.exports = {
  ACCEPTED_TYPES,
  MAX_BYTES,
  RESIZABLE_TYPES,
  processQueueFor,
  heavyWeight,
};
