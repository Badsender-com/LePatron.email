'use strict';

const Vue = require('vue/dist/vue.common');
const ImageEditor = require('../vue/components/image-editor/editor.js');

/**
 * Opens the image editor on the image a user just picked or asked to retouch.
 *
 * This is the contract the upload widget (badsender-fileupload-extension.js)
 * relies on, and it did not change with the editor (ADR 0033): saving puts the
 * edited File in place of the one received, then calls `next`; leaving without
 * saving calls `abort` and touches nothing.
 *
 * @param {Function} next called once the edited file is in the upload queue
 * @param {Function} abort called when the user leaves without saving
 * @param {{files: File[]}} data the upload's data, whose `files` is the queue
 * @param {{index: number, name: string, type: string}} file the file being edited
 * @param {object} messages the translated strings of the upload widget
 * @param {HTMLElement|null} parent unused: the editor is appended to the body,
 *   out of any stacking context
 * @param {HTMLImageElement} image the picked image, already loaded
 * @param {object} [imageSources] where other pictures can be taken from, besides
 *   the computer (ext/editor-image-sources.js); none, none are offered
 * @param {{editingExisting?: boolean}} [options] `editingExisting` when the image
 *   is one that is already stored and was opened to be retouched, which cannot
 *   be sent on as it is (the editor makes a copy)
 */
export function OpenEditor(
  next,
  abort,
  data,
  file,
  messages,
  parent,
  image,
  imageSources,
  { editingExisting = false } = {}
) {
  const mountPoint = document.createElement('div');
  document.body.appendChild(mountPoint);

  let app = null;
  const leave = (then) => {
    app.$destroy();
    if (app.$el.parentNode) app.$el.parentNode.removeChild(app.$el);
    then();
  };

  app = new Vue({
    render: (h) =>
      h(ImageEditor, {
        props: {
          image,
          file,
          messages,
          imageSources: imageSources || null,
          fresh: !editingExisting,
        },
        on: {
          save: (edited) => {
            data.files[file.index] = edited;
            leave(next);
          },
          close: () => leave(abort),
          // the file as it was picked goes on as it is: nothing replaces it
          'send-as-is': () => leave(next),
        },
      }),
  }).$mount(mountPoint);
}
