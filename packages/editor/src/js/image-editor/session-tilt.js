'use strict';

// The tilt part of a session (ADR 0033): turning the base image by any angle.
// See tilt.js for what that does to the saved area.

const matrix = require('./matrix');
const layers = require('./layers');
const tilt = require('./tilt');

/**
 * @param {object} session what the tilt needs of the session
 * @param {{measured: object}} session.transient what the canvas measured
 * @param {() => object} session.state the state of the image
 * @param {(next: (state: object) => object) => void} session.change one step
 */
function tiltActions({ transient, state, change, settle }) {
  return {
    /**
     * Turns the base image to an angle, as it was before it was turned: the
     * saved area grows to hold it, and the layers turn with it. A tilt of 0
     * gives the image back as it was.
     * @param {number} degrees
     * @param {{live?: boolean}} [options] `live` for an angle a handle goes
     *   through as it is dragged: those make one step, not each their own
     */
    setTilt(degrees, { live = false } = {}) {
      const angle = tilt.normalize(degrees);
      if (angle === state().tilt) {
        // a handle let go where it already was: the drag is over all the same
        if (!live) settle();
        return;
      }
      change((next) => {
        // the image as it was before it was turned, which an earlier tilt kept
        const from = next.tiltFrom || {
          width: next.width,
          height: next.height,
          matrix: [...next.matrix],
        };
        const before = next.tiltFrom
          ? tilt.frameFor(from.width, from.height, next.tilt).matrix
          : [...matrix.IDENTITY];
        const after = tilt.frameFor(from.width, from.height, angle);
        // the layers go from where the old angle had them to where the new one does
        next.layers = layers.carried(
          next.layers,
          matrix.then(matrix.invert(before), after.matrix),
          angle - next.tilt,
          transient.measured
        );
        next.matrix = matrix.then(from.matrix, after.matrix);
        next.width = after.width;
        next.height = after.height;
        next.tilt = angle;
        next.tiltFrom = angle === 0 ? null : from;
        return next;
      }, { merge: live && 'tilt' });
    },
  };
}

module.exports = { tiltActions };
