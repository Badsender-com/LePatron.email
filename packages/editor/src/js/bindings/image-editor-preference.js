'use strict';

// The checkbox of the gallery that says whether the image editor opens on every
// image that is uploaded (ADR 0033). It is the user's own choice, kept in the
// browser; the editor itself only asks it (image-editor/preferences.js).

const ko = require('knockout');
const preferences = require('../image-editor/preferences');

ko.bindingHandlers.imageEditorOpensOnUpload = {
  init(element) {
    element.checked = preferences.opensOnUpload();
    element.addEventListener('change', () => {
      preferences.setOpensOnUpload(element.checked);
    });
  },
};
