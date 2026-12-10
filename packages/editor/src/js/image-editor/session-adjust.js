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
 * @param {() => void} session.settle ends the gesture that is going on
 */
function adjustActions({ state, change, settle }) {
  // `live` values are one gesture for each adjustment: two sliders dragged one
  // after the other are two steps
  const set = (values, live) => {
    const next = adjust.resolve(values, state().adjustments);
    const merge = live && `adjust:${Object.keys(values).sort().join(',')}`;
    if (same(next, state().adjustments)) {
      // the slider let go where it already was: its drag is over all the same
      if (!live) settle();
      return;
    }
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
