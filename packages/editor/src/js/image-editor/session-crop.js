'use strict';

// The crop part of a session (ADR 0033): the selection being drawn, which is
// not part of the image until it is applied, and so not part of its history.

const matrix = require('./matrix');
const crop = require('./crop');
const layers = require('./layers');
const tilt = require('./tilt');

/**
 * @param {object} session what the crop needs of the session
 * @param {{selection: object|null}} session.transient where the selection lives
 * @param {() => {width: number, height: number}} session.frame the saved image
 * @param {() => object} session.state the state of the image
 * @param {(next: (state: object) => object) => void} session.change one step
 */
function cropActions({ transient, frame, state, change }) {
  const actions = {
    cropRatios: () => [...crop.RATIOS],

    /**
     * Starts drawing a crop: the largest selection of the ratio, centred. Called
     * again, it starts over with another ratio.
     * @param {{ratio?: string, orientation?: 'landscape'|'portrait'}} options
     */
    startCrop({ ratio = 'free', orientation = 'landscape' } = {}) {
      if (!crop.RATIOS.includes(ratio)) {
        throw new RangeError(`there is no crop ratio ${ratio}`);
      }
      transient.selection = {
        ratio,
        orientation,
        ...crop.largestCentred(frame(), ratio, orientation),
      };
    },

    setCropOrientation(orientation) {
      const { selection } = transient;
      if (!selection) return;
      transient.selection = {
        ...selection,
        orientation,
        ...(selection.ratio === 'free'
          ? {}
          : crop.largestCentred(frame(), selection.ratio, orientation)),
      };
    },

    // The selection moved or resized, by hand: kept inside the image and in its ratio
    setCropRect(rect) {
      const { selection } = transient;
      if (!selection) return;
      transient.selection = {
        ...selection,
        ...crop.fit(frame(), selection, rect),
      };
    },

    // A size typed: with a ratio one side leads and gives the other
    setCropSize({ width: typedWidth, height: typedHeight }) {
      const { selection } = transient;
      if (!selection) return;
      const typed = [typedWidth, typedHeight].filter((side) => side != null);
      if (!typed.length || !typed.every(Number.isFinite)) {
        throw new RangeError('a crop size needs a width or a height, as numbers');
      }
      let nextWidth = typedWidth == null ? selection.width : typedWidth;
      const nextHeight = typedHeight == null ? selection.height : typedHeight;
      if (typedWidth == null && selection.ratio !== 'free') {
        nextWidth =
          nextHeight * crop.ratioValue(selection.ratio, selection.orientation);
      }
      actions.setCropRect({ ...selection, width: nextWidth, height: nextHeight });
    },

    // The selection becomes the saved image, and the layers move with it. The
    // whole image is no crop at all.
    applyCrop() {
      const { selection } = transient;
      if (!selection) return;
      const { x, y, width: w, height: h } = selection;
      if (x === 0 && y === 0 && w === state().width && h === state().height) {
        transient.selection = null;
        return;
      }
      change((next) => {
        tilt.settle(next);
        next.matrix = matrix.translate(next.matrix, -x, -y);
        next.layers = layers.moved(next.layers, -x, -y);
        next.width = w;
        next.height = h;
        return next;
      });
    },

    cancelCrop() {
      transient.selection = null;
    },
  };
  return actions;
}

module.exports = { cropActions };
