'use strict';

// What the editor does with the corners tool: the methods of the component,
// kept apart so that it stays readable. They run on it: `this` is the editor,
// with its session and its `sync`.
module.exports = {
  setCorners({ target, value }) {
    this.session.setCorners(target, value);
    this.sync();
  },
};
