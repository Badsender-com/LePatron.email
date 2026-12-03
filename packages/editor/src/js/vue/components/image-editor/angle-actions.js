'use strict';

// What the editor does with angles typed or dragged by hand: the methods of the
// component, kept apart so that it stays readable. They run on it: `this` is
// the editor, with its session and its `sync`.
module.exports = {
  // The base image, as its handle goes through the angles: one step in all
  tiltLive(degrees) {
    this.session.setTilt(degrees, { live: true });
    this.sync();
  },
  tiltTo(degrees) {
    this.session.setTilt(degrees);
    this.sync();
  },
  // The layer that is selected
  rotateLayer(degrees) {
    if (!this.selectedId) return;
    this.session.setLayerRotation(this.selectedId, degrees);
    this.sync();
  },
};
