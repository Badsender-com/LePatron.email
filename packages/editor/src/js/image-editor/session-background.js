'use strict';

// The background part of a session (ADR 0033): a colour behind the image and
// the layers, which shows wherever the saved area is empty. One step of the
// history, and none when it changes nothing.

const { normalizeColor } = require('./color');

/**
 * @param {object} session what the background needs of the session
 * @param {() => object} session.state the state of the image
 * @param {(next: (state: object) => object) => void} session.change one step
 */
function backgroundActions({ state, change }) {
  return {
    /**
     * Fills what is empty in the saved area with a colour: what the base image
     * leaves transparent, the corners it was rounded to, the corners an angle
     * leaves empty. None takes it off.
     * @param {string|null} color any colour, written back as #rrggbb
     */
    setBackground(color) {
      let next = null;
      if (color !== null) {
        next = normalizeColor(color);
        if (!next) throw new RangeError(`${color} is not a colour`);
      }
      if (next === state().background) return;
      change((draft) => {
        draft.background = next;
        return draft;
      });
    },
  };
}

module.exports = { backgroundActions };
