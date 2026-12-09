'use strict';

// What the editor does with the crop tool: the methods of the component, kept
// apart so that the component stays readable. They run on it: `this` is the
// editor, with its session and its `sync`.
const { parseRatio } = require('../../../image-editor/crop');

module.exports = {
    chooseRatio(ratio) {
      this.session.startCrop({ ratio, orientation: this.crop.orientation });
      this.sync();
    },
    // A ratio typed in the field: kept when it is one, the field is put back
    // to the ratio there is when it is not
    customRatio(event) {
      const ratio = parseRatio(event.target.value);
      if (!ratio) {
        event.target.value = '';
        return;
      }
      this.chooseRatio(ratio);
    },
    toggleOrientation() {
      this.session.setCropOrientation(
        this.crop.orientation === 'portrait' ? 'landscape' : 'portrait'
      );
      this.sync();
    },
    // A crop size typed in one of the fields, as for the resize
    cropSizeTo(side, event) {
      const typed = event.target.value.trim();
      const value = Number(typed);
      if (typed === '' || !Number.isFinite(value)) {
        this.writeSizeFields();
        return;
      }
      this.session.setCropSize({ [side]: value });
      this.sync();
    },
    // the selection, moved or resized on the canvas
    onCrop(rect) {
      this.session.setCropRect(rect);
      this.sync();
    },
    applyCrop() {
      this.session.applyCrop();
      this.tool = null;
      this.sync();
    },
    cancelCrop() {
      this.session.cancelCrop();
      this.tool = null;
      this.sync();
    },
};
