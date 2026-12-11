'use strict';

// The model of one editing session of the image editor (ADR 0033): plain data
// and plain functions, no canvas, so that everything the editor decides can be
// tested without drawing anything. The canvas module draws what this says.

const matrix = require('./matrix');
const size = require('./size');
const layers = require('./layers');
const corners = require('./corners');
const { cropActions } = require('./session-crop');
const { cornerActions } = require('./session-corners');
const tilt = require('./tilt');
const { tiltActions } = require('./session-tilt');
const { backgroundActions } = require('./session-background');
const { shadowActions } = require('./session-shadow');
const { adjustActions } = require('./session-adjust');
const { openedState } = require('./session-state');
const shadow = require('./shadow');
const { savedOutput, LOSSY_QUALITY } = require('./output-format');
const { layerActions } = require('./session-layers');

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
  const opened = openedState({ width, height });
  let state = clone(opened);
  const undoable = [];
  let redoable = [];

  // Not part of the image, so not part of the history: whether resizing keeps
  // the ratio, whether the last size asked for was cut to the ceiling, the
  // crop being drawn, which becomes a step only when it is applied, and what
  // the canvas measured of the texts
  let ratioLocked = true;
  let capped = false;
  const transient = {
    selection: null,
    measured: {},
    lastId: 0,
    merging: false,
  };

  // Every action goes through here: it is one step of the history. A `merge`
  // change names the gesture it is part of, and follows the one before it when
  // that was of the same gesture, so that a handle dragged through a hundred
  // angles is one step and not a hundred. Two gestures never share a step:
  // another name starts one, and so does a gesture that was let go (`settle`).
  function change(next, { merge = false } = {}) {
    if (!(merge && transient.merging === merge)) {
      undoable.push(clone(state));
      if (undoable.length > HISTORY_LIMIT) undoable.shift();
      redoable = [];
    }
    transient.merging = merge;
    capped = false;
    transient.selection = null;
    // a radius that no longer fits the size the image or a layer now has
    state = corners.capAll(next(clone(state)));
  }

  function restore(from, to) {
    from.push(clone(state));
    transient.merging = false;
    capped = false;
    transient.selection = null;
    state = to.pop();
  }

  const frame = () => ({ width: state.width, height: state.height });
  const access = {
    transient,
    frame,
    state: () => state,
    change: (next, options) => change(next, options),
    // the gesture is over: what comes next is a step of its own
    settle: () => {
      transient.merging = false;
    },
  };

  return {
    ...cropActions(access),
    ...layerActions(access),
    ...cornerActions(access),
    ...tiltActions(access),
    ...backgroundActions(access),
    ...shadowActions(access),
    ...adjustActions(access),

    // a handle let go, a key released: what comes next is a step of its own
    endGesture: () => access.settle(),

    state: () => ({
      ...clone(state),
      crop: transient.selection ? { ...transient.selection } : null,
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
        tilt.settle(next);
        for (let turn = 0; turn < Math.abs(degrees / 90); turn += 1) {
          next.layers = layers.turned(
            next.layers,
            next,
            Math.sign(degrees),
            transient.measured
          );
          next.base.corners = corners.turned(
            next.base.corners,
            Math.sign(degrees)
          );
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
        tilt.settle(next);
        next.layers = layers.mirrored(
          next.layers,
          next,
          axis,
          transient.measured
        );
        next.base.corners = corners.mirrored(next.base.corners, axis);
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
      // The size there is, asked for again or cut back to it by the ceiling,
      // is not a step: what could be redone still can, and the ceiling is told
      const asking = { width: asked, height: askedHeight };
      const wanted = size.resolve(state, asking, ratioLocked);
      const same = wanted.width === state.width && wanted.height === state.height;
      if (same && !state.tilt) {
        capped = wanted.capped;
        return;
      }
      change((next) => {
        tilt.settle(next);
        const resized = size.resolve(next, asking, ratioLocked);
        capped = resized.capped;
        next.layers = layers.scaled(
          next.layers,
          resized.width / next.width,
          resized.height / next.height,
          transient.measured
        );
        const glyph = Math.sqrt(
          (resized.width / next.width) * (resized.height / next.height)
        );
        next.base.corners = corners.scaled(next.base.corners, glyph);
        next.base.shadow = shadow.scaled(next.base.shadow, glyph);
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
     * the canvas has to apply to the image to draw it. The size is that of the
     * saved area, which the shadow of the base image makes larger than the
     * image (`frame`), by `margin`.
     * @returns {{width: number, height: number, matrix: number[], frame: {width: number, height: number}, margin: {left: number, top: number, right: number, bottom: number}, mimeType: string, label: string, quality?: number, changedForTransparency: boolean}}
     */
    output: () => savedOutput(clone(state), { mimeType, label }, { width, height }),
  };
}

module.exports = {
  createSession,
  LOSSY_QUALITY,
  HISTORY_LIMIT,
  MAX_SIZE: size.MAX_SIZE,
};
