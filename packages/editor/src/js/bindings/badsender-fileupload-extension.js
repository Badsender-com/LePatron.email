'use strict';
import { OpenEditor } from './image-editor';
import { shouldOpenEditor } from '../image-editor/preferences';

const $ = require('jquery');


// https://github.com/gabn88/jQuery-File-Upload/commit/8041a660fe6703c048eb24282b18fa9cb7b17400
// https://github.com/blueimp/jQuery-File-Upload/wiki/Process-queue-API-examples
// https://github.com/tkvw/jQuery-File-Upload/blob/dca36beedae87c0cc50c456c0dd0e2b57ab6404e/js/jquery.fileupload-image-editor.js

$.widget(`blueimp.fileupload`, $.blueimp.fileupload, {
  processActions: {
    cropImage(data) {
      const dfd = $.Deferred();

      const next = () => dfd.resolveWith(this, [data]);
      const abort = () => dfd.rejectWith(this, [data]);

      const { files, index } = data;
      // Reopening the editor on a stored image can only ever produce a new
      // gallery entry — the stored name is the md5 of the content, so the
      // original is never touched. The button says so rather than promising
      // a save in place. `editingExistingImage` is set by
      // ext/badsender-edit-image.js and reaches here because blueimp merges
      // whatever is handed to `add` into the options the process queue sees.
      //
      // The fallback matters: the hardcoded message bag in fileupload.js is
      // incomplete, and a missing key would otherwise label the button
      // "undefined".
      const bag = data.messages || {};
      const messages = data.editingExistingImage
        ? $.extend({}, bag, { upload: bag.upload_as_new || bag.upload })
        : bag;
      const originalFile = files[index];
      const { name, type } = originalFile;
      // The editor modal is appended to document.body in initEditor(), so this
      // dropZone is only a legacy hint and may safely be null.
      const dropZone = document.getElementById("toolimagesgallery") || document.getElementById("dialoggallerymailing")

      // A GIF or an SVG is not flattened by an editor, and a user who does not
      // want the editor on every upload is not given it (a picture they chose to
      // retouch always is)
      if (!shouldOpenEditor({ type, editingExistingImage: data.editingExistingImage })) {
        return next();
      }

      // convert file to base64
      const reader = new FileReader();
      reader.readAsDataURL(originalFile);
      reader.addEventListener(`load`, onFileLoad);
      reader.addEventListener(`error`, () => {
        console.error(`can't read the file`);
        abort();
      });
      // image is loaded
      // Let's start!
      function onFileLoad() {
        const fileResult = reader.result;
        const image = new Image();
        image.src = fileResult;
        image.onload = () => {
          try {
            OpenEditor(next, abort, data, { index: index, name: name, type: type }, messages, dropZone, image, data.imageSources, { editingExisting: Boolean(data.editingExistingImage) });
          } catch (error) {
            console.log({error});
          }
        };
      }

      return dfd.promise();
    },
  },
});
