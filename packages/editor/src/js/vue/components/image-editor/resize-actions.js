'use strict';

// What the editor does with the resize tool: the methods of the component, kept
// apart so that it stays readable. They run on it: `this` is the editor, with
// its session and its `sync`.
module.exports = {
    // A size typed in one of the fields, committed when it is left. Something
    // that is not a number puts the field back to the size there is.
    resizeTo(side, event) {
      const typed = event.target.value.trim();
      const value = Number(typed);
      if (typed === '' || !Number.isFinite(value)) {
        this.writeSizeFields();
        return;
      }
      this.session.resize({ [side]: value });
      this.sync();
    },
    // A width an email is made for: its width, in the ratio of the image
    resizeToPreset(width) {
      this.session.setRatioLocked(true);
      this.ratioLocked = true;
      this.session.resize({ width });
      this.sync();
    },
    toggleRatio() {
      this.session.setRatioLocked(!this.session.isRatioLocked());
      this.ratioLocked = this.session.isRatioLocked();
      this.syncResizeMode();
    },
    // A handle being dragged: the fields follow, and nothing is done to the
    // image, or to the history, until it is let go
    onResizeDrag(size) {
      this.size = {
        width: Math.round(size.width),
        height: Math.round(size.height),
      };
      this.writeSizeFields();
    },
    onResizeEnd(size) {
      this.session.resize({ width: size.width, height: size.height });
      this.sync();
    },
};
