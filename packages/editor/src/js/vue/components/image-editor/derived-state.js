'use strict';

const ZOOM_STEPS = require('./zoom-steps');

// What the editor shows that follows from what it holds: the computed
// properties, kept apart so that it stays readable. They run on it: `this` is
// the editor, with its `zoom`, `warnings` and `messages`.
module.exports = {
    canZoomIn() {
      return this.zoom < ZOOM_STEPS[ZOOM_STEPS.length - 1];
    },
    canZoomOut() {
      return this.zoom > ZOOM_STEPS[0];
    },
    // the first warning worth showing, in the user's language
    warningText() {
      const texts = {
        'size-capped': this.messages.editor_resize_capped,
        'enlarging-past-original': this.messages.editor_resize_enlarging,
      };
      const code = this.warnings.find((warning) => texts[warning]);
      return code ? texts[code] : '';
    },
};
