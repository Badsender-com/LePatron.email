'use strict';

// What the editor does with the adjust tool: the methods of the component, kept
// apart so that it stays readable. They run on it: `this` is the editor, with its
// session and its `sync`.
module.exports = {
  setAdjustments({ values, live }) {
    this.session.setAdjustments(values, { live });
    this.sync();
  },
  resetAdjustments() {
    this.session.resetAdjustments();
    this.sync();
  },
};
