'use strict';

const { loadImage } = require('../../../ext/editor-image-sources');

// A picture laid over the image takes at most this share of it, each way, so
// that it lands where it can be seen and moved
const SHARE_OF_IMAGE = 0.5;

// What the editor does with the image tool and the pictures it adds: the
// methods of the component, kept apart so that it stays readable. They run on
// it: `this` is the editor, with its session, its canvas and its `sync`.
module.exports = {
  // The picture is in the canvas's hands, and the session has a layer for it
  addPicture({ picture, source, label }) {
    const { width, height } = this.size;
    const scale = Math.min(
      1,
      (width * SHARE_OF_IMAGE) / picture.naturalWidth,
      (height * SHARE_OF_IMAGE) / picture.naturalHeight
    );
    const layerWidth = Math.max(Math.round(picture.naturalWidth * scale), 1);
    const layerHeight = Math.max(Math.round(picture.naturalHeight * scale), 1);
    this.canvas.registerImage(source, picture);
    this.selectedId = this.session.addImage({
      source,
      label,
      x: Math.round((width - layerWidth) / 2),
      y: Math.round((height - layerHeight) / 2),
      width: layerWidth,
      height: layerHeight,
    });
    this.sync();
  },

  // A file of the computer
  addImageFromFile(file) {
    this.imageError = '';
    this.readingImage = true;
    return loadImage(file)
      .then((picture) => {
        this.fileCount += 1;
        this.addPicture({
          picture,
          source: `file:${this.fileCount}`,
          label: file.name,
        });
      })
      .catch(() => {
        this.imageError = this.messages.editor_image_invalid;
      })
      .then(() => {
        this.readingImage = false;
      });
  },

  openGallery() {
    this.imageError = '';
    this.pickingFromGallery = true;
  },
  closeGallery() {
    this.pickingFromGallery = false;
  },

  // A picture of the gallery, read from where it is stored
  addImageFromGallery({ name, label }) {
    this.pickingFromGallery = false;
    this.imageError = '';
    this.readingImage = true;
    return this.imageSources
      .read(name)
      .then((picture) => {
        this.addPicture({ picture, source: `gallery:${name}`, label });
      })
      .catch((error) => {
        console.error('[image editor] could not read the picture', error);
        this.imageError = this.messages.editor_gallery_read_failed;
      })
      .then(() => {
        this.readingImage = false;
      });
  },
};
