'use strict';

// What the editor does with the shadow tool: the methods of the component, kept
// apart so that it stays readable. They run on it: `this` is the editor, with
// its session and its `sync`.
module.exports = {
  setShadow({ target, value }) {
    this.session.setShadow(target, value);
    this.sync();
  },
};
