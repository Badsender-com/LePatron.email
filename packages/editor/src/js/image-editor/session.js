'use strict';

// The model of one editing session of the image editor (ADR 0033): plain data
// and plain functions, no canvas, so that everything the editor decides can be
// tested without drawing anything. The canvas module draws what this says.

const matrix = require('./matrix');
const crop = require('./crop');
const size = require('./size');

// Formats that are re-encoded with a quality setting. Anything else is saved
// as a PNG, so that transparency survives the round trip.
const LOSSY_MIME_TYPES = ['image/jpeg', 'image/webp'];
const LOSSY_QUALITY = 0.85;

// How many steps can be undone. The oldest are forgotten, and are the reason
// the session compares itself with how it was opened rather than counting
// steps to know whether anything changed.
const HISTORY_LIMIT = 50;

const clone = (value) => JSON.parse(JSON.stringify(value));
// States are compared to a millionth of a pixel: stretching to a third and
// back is not exactly one in floating point, and is no change for anyone
const key = (state) =>
  JSON.stringify({
    ...state,
    matrix: state.matrix.map((value) => Math.round(value * 1e6) / 1e6),
  });
const same = (a, b) => key(a) === key(b);

/**
 * @param {object} source what the session is opened on
 * @param {number} source.width natural width of the image, in px
 * @param {number} source.height natural height of the image, in px
 * @param {string} source.mimeType type of the file the image comes from
 * @param {string} source.label label the saved copy carries
 */
function createSession({ width, height, mimeType, label }) {
  // Everything an action can change, and everything undo gives back: the size
  // of the saved image, where the source lands in it (see matrix.js), and what
  // has been done to get there, which the screen shows. Flips are those of the
  // image as it is seen, after the rotation.
  const opened = {
    width,
    height,
    rotation: 0,
    flipX: false,
    flipY: false,
    matrix: [...matrix.IDENTITY],
  };
  let state = clone(opened);
  const undoable = [];
  let redoable = [];

  // Not part of the image, so not part of the history: whether resizing keeps
  // the ratio, whether the last size asked for was cut to the ceiling, and the
  // crop being drawn, which becomes a step only when it is applied
  let ratioLocked = true;
  let capped = false;
  let selection = null;

  // Every action goes through here: it is one step of the history
  function change(next) {
    undoable.push(clone(state));
    if (undoable.length > HISTORY_LIMIT) undoable.shift();
    redoable = [];
    capped = false;
    selection = null;
    state = next(clone(state));
  }

  function restore(from, to) {
    from.push(clone(state));
    capped = false;
    selection = null;
    state = to.pop();
  }

  const frame = () => ({ width: state.width, height: state.height });

  return {
    state: () => ({
      ...clone(state),
      crop: selection ? { ...selection } : null,
    }),

    /**
     * Turns the image by a number of quarter turns, to the right when positive.
     * @param {number} degrees a multiple of 90
     */
    rotate(degrees) {
      if (!Number.isInteger(degrees / 90)) {
        throw new RangeError(`cannot rotate by ${degrees} degrees`);
      }
      if (degrees === 0) return;
      change((next) => {
        for (let turn = 0; turn < Math.abs(degrees / 90); turn += 1) {
          next.matrix = matrix.quarterTurn(
            next.matrix,
            { width: next.width, height: next.height },
            Math.sign(degrees)
          );
          [next.width, next.height] = [next.height, next.width];
        }
        next.rotation = (((next.rotation + degrees) % 360) + 360) % 360;
        return next;
      });
    },

    /**
     * Mirrors the image, as it is seen: 'x' left to right, 'y' top to bottom.
     * @param {'x'|'y'} axis
     */
    mirror(axis) {
      if (axis !== 'x' && axis !== 'y') {
        throw new RangeError(`cannot mirror on the axis ${axis}`);
      }
      change((next) => {
        next.matrix = matrix.mirror(
          next.matrix,
          { width: next.width, height: next.height },
          axis
        );
        const flip = axis === 'x' ? 'flipX' : 'flipY';
        next[flip] = !next[flip];
        return next;
      });
    },

    /**
     * Gives the image a new size, in px. With the ratio locked (the default) one
     * side is enough and gives the other, the width leading if both are given;
     * unlocked, each side is its own. No side goes past the ceiling, and none
     * under one pixel.
     * @param {{width?: number, height?: number}} size
     */
    resize({ width: asked, height: askedHeight } = {}) {
      const given = [asked, askedHeight].filter((side) => side !== undefined);
      if (!given.length || !given.every(Number.isFinite)) {
        throw new RangeError('resize needs a width or a height, as numbers');
      }
      change((next) => {
        const resized = size.resolve(
          next,
          { width: asked, height: askedHeight },
          ratioLocked
        );
        capped = resized.capped;
        next.matrix = matrix.scale(
          next.matrix,
          resized.width / next.width,
          resized.height / next.height
        );
        next.width = resized.width;
        next.height = resized.height;
        return next;
      });
    },

    // Whether resizing keeps the ratio. Closed at first: a picture stretched by
    // a slip of the hand is worse than one that will not stretch.
    setRatioLocked(locked) {
      ratioLocked = Boolean(locked);
    },
    isRatioLocked: () => ratioLocked,

    /**
     * What the user should know about the size, without being stopped by it:
     * 'size-capped' when what was asked went past the ceiling, and
     * 'enlarging-past-original' when the pixels of the image are stretched,
     * which blurs it. Judged on the stretch, not the size: a crop then a resize
     * back to the size it had enlarges what is left.
     * @returns {string[]}
     */
    warnings() {
      const stretch = matrix.scaleOf(state.matrix);
      return [
        ...(capped ? ['size-capped'] : []),
        ...(stretch.x > 1 + 1e-6 || stretch.y > 1 + 1e-6
          ? ['enlarging-past-original']
          : []),
      ];
    },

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
      selection = {
        ratio,
        orientation,
        ...crop.largestCentred(frame(), ratio, orientation),
      };
    },

    setCropOrientation(orientation) {
      if (!selection) return;
      selection = {
        ...selection,
        orientation,
        ...(selection.ratio === 'free'
          ? {}
          : crop.largestCentred(frame(), selection.ratio, orientation)),
      };
    },

    // The selection moved or resized, by hand: kept inside the image and in its ratio
    setCropRect(rect) {
      if (!selection) return;
      selection = { ...selection, ...crop.fit(frame(), selection, rect) };
    },

    // A size typed: with a ratio one side leads and gives the other
    setCropSize({ width: typedWidth, height: typedHeight }) {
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
      this.setCropRect({ ...selection, width: nextWidth, height: nextHeight });
    },

    // The selection becomes the saved image. The whole image is no crop at all.
    applyCrop() {
      if (!selection) return;
      const { x, y, width: w, height: h } = selection;
      if (x === 0 && y === 0 && w === state.width && h === state.height) {
        selection = null;
        return;
      }
      change((next) => {
        next.matrix = matrix.translate(next.matrix, -x, -y);
        next.width = w;
        next.height = h;
        return next;
      });
    },

    cancelCrop() {
      selection = null;
    },

    // Back to the image as it was opened, as one step that can be undone. Not
    // a step at all when there is nothing to go back from.
    reset() {
      if (same(state, opened)) return;
      change(() => clone(opened));
    },

    canUndo: () => undoable.length > 0,
    canRedo: () => redoable.length > 0,

    undo() {
      if (undoable.length) restore(redoable, undoable);
    },

    redo() {
      if (redoable.length) restore(undoable, redoable);
    },

    // Whether closing the editor would lose something: the image is not as it
    // was opened. Compared with it, not with the history, which forgets.
    isDirty: () => !same(state, opened),

    /**
     * What saving writes: the size, the type, the label of the copy, and what
     * the canvas has to apply to the image to draw it.
     * @returns {{width: number, height: number, rotation: number, flipX: boolean, flipY: boolean, matrix: number[], mimeType: string, label: string, quality?: number}}
     */
    output() {
      const lossy = LOSSY_MIME_TYPES.includes(mimeType);
      return {
        ...clone(state),
        mimeType: lossy ? mimeType : 'image/png',
        label,
        ...(lossy ? { quality: LOSSY_QUALITY } : {}),
      };
    },
  };
}

module.exports = {
  createSession,
  LOSSY_QUALITY,
  HISTORY_LIMIT,
  MAX_SIZE: size.MAX_SIZE,
};
