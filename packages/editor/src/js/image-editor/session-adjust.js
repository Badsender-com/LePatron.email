'use strict';

// The adjustments part of a session (ADR 0033): black and white, brightness and
// contrast of the base image. One step of the history each, and none when they
// change nothing.

const adjust = require('./adjust');

const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);

/**
 * @param {object} session what the adjustments need of the session
 * @param {() => object} session.state the state of the image
 * @param {(next: (state: object) => object, options?: object) => void} session.change one step
 */
function adjustActions({ state, change }) {
  const set = (values, merge) => {
    const next = adjust.resolve(values, state().adjustments);
    if (same(next, state().adjustments)) return;
    change(
      (draft) => {
        draft.adjustments = next;
        return draft;
      },
      { merge }
    );
  };

  return {
    // what there is to adjust, in the order it is offered
    adjustmentNames: () => [...adjust.NAMES],

    /**
     * Sets some of the adjustments, the others staying as they are.
     * @param {{grayscale?: boolean, brightness?: number, contrast?: number}} values
     * @param {{live?: boolean}} [options] `live` for the values a slider goes
     *   through as it is dragged: those make one step, not each their own
     */
    setAdjustments(values, { live = false } = {}) {
      set(values, live);
    },

    // Back to none, as one step that can be undone
    resetAdjustments() {
      set({ ...adjust.NONE }, false);
    },
  };
}

module.exports = { adjustActions };
