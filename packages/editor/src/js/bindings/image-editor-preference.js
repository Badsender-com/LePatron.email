'use strict';

// The checkbox of the gallery that says whether the image editor opens on every
// image that is uploaded (ADR 0033). It is the user's own choice, kept in the
// browser; the editor itself only asks it (image-editor/preferences.js).

const ko = require('knockout');
const preferences = require('../image-editor/preferences');

// Every gallery has the checkbox (the email's, the template's, in the side bar
// and in the dialog) and it is one choice: ticking one ticks them all
const boxes = new Set();

ko.bindingHandlers.imageEditorOpensOnUpload = {
  init(element) {
    element.checked = preferences.opensOnUpload();
    boxes.add(element);
    element.addEventListener('change', () => {
      preferences.setOpensOnUpload(element.checked);
      boxes.forEach((box) => {
        box.checked = element.checked;
      });
    });
    const disposal = ko.utils && ko.utils.domNodeDisposal;
    if (disposal) {
      disposal.addDisposeCallback(element, () => boxes.delete(element));
    }
  },
};
