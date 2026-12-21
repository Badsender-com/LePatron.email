'use strict';

// What the editor does with the zoom: the methods of the component, kept apart
// so that it stays readable. They run on it: `this` is the editor, with its
// canvas and its `zoom`.

const ZOOM_STEPS = require('./zoom-steps');

module.exports = {
    setZoom(percent) {
      this.zoom = percent;
      this.canvas.setZoom(percent / 100);
    },
    zoomIn() {
      const next = ZOOM_STEPS.find((step) => step > this.zoom);
      if (next) this.setZoom(next);
    },
    zoomOut() {
      const previous = [...ZOOM_STEPS]
        .reverse()
        .find((step) => step < this.zoom);
      if (previous) this.setZoom(previous);
    },
    onWheel(event) {
      if (event.deltaY < 0) this.zoomIn();
      else if (event.deltaY > 0) this.zoomOut();
    },
};
