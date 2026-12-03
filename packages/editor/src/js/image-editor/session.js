'use strict';

// The model of one editing session of the image editor (ADR 0033): plain data
// and plain functions, no canvas, so that everything the editor decides can be
// tested without drawing anything. The canvas module draws what this says.

// Formats that are re-encoded with a quality setting. Anything else is saved
// as a PNG, so that transparency survives the round trip.
const LOSSY_MIME_TYPES = ['image/jpeg', 'image/webp'];
const LOSSY_QUALITY = 0.85;

// How many steps can be undone. The oldest are forgotten, and are the reason
// the session compares itself with how it was opened rather than counting
// steps to know whether anything changed.
const HISTORY_LIMIT = 50;

// The longest side an image can be given, in px: past it a file is too heavy
// for an email
const MAX_SIZE = 4000;

const clone = (value) => JSON.parse(JSON.stringify(value));
const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);

/**
 * @param {object} source what the session is opened on
 * @param {number} source.width natural width of the image, in px
 * @param {number} source.height natural height of the image, in px
 * @param {string} source.mimeType type of the file the image comes from
 * @param {string} source.label label the saved copy carries
 */
function createSession({ width, height, mimeType, label }) {
  // Everything an action can change, and everything undo gives back. Flips are
  // those of the image as it is seen, after the rotation.
  const opened = { width, height, rotation: 0, flipX: false, flipY: false };
  let state = clone(opened);
  const undoable = [];
  let redoable = [];

  // Not part of the image, so not part of the history: whether resizing keeps
  // the ratio, and whether the last size asked for was cut to the ceiling
  let ratioLocked = true;
  let capped = false;

  // Every action goes through here: it is one step of the history
  function change(next) {
    undoable.push(clone(state));
    if (undoable.length > HISTORY_LIMIT) undoable.shift();
    redoable = [];
    capped = false;
    state = next(clone(state));
  }

  return {
    state: () => clone(state),

    /**
     * Turns the image by a number of quarter turns, to the right when positive.
     * @param {number} degrees a multiple of 90
     */
    rotate(degrees) {
      if (!Number.isInteger(degrees / 90)) {
        throw new RangeError(`cannot rotate by ${degrees} degrees`);
      }
      change((next) => {
        next.rotation = (((next.rotation + degrees) % 360) + 360) % 360;
        if (Math.abs(degrees / 90) % 2 === 1) {
          [next.width, next.height] = [next.height, next.width];
        }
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
      const key = axis === 'x' ? 'flipX' : 'flipY';
      change((next) => {
        next[key] = !next[key];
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
        let nextWidth = next.width;
        let nextHeight = next.height;
        if (ratioLocked) {
          const ratio = next.height / next.width;
          if (asked !== undefined) {
            nextWidth = asked;
            nextHeight = asked * ratio;
          } else {
            nextHeight = askedHeight;
            nextWidth = askedHeight / ratio;
          }
          const longest = Math.max(nextWidth, nextHeight);
          if (longest > MAX_SIZE) {
            nextWidth = (nextWidth * MAX_SIZE) / longest;
            nextHeight = (nextHeight * MAX_SIZE) / longest;
            capped = true;
          }
        } else {
          if (asked !== undefined) nextWidth = asked;
          if (askedHeight !== undefined) nextHeight = askedHeight;
          if (nextWidth > MAX_SIZE || nextHeight > MAX_SIZE) capped = true;
        }
        const whole = (side) => Math.min(MAX_SIZE, Math.max(1, Math.round(side)));
        next.width = whole(nextWidth);
        next.height = whole(nextHeight);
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
     * 'enlarging-past-original' when a side is longer than the pixels the
     * image has, which blurs it. The original is the image as it is turned.
     * @returns {string[]}
     */
    warnings() {
      const turned = state.rotation % 180 !== 0;
      const originalWidth = turned ? height : width;
      const originalHeight = turned ? width : height;
      return [
        ...(capped ? ['size-capped'] : []),
        ...(state.width > originalWidth || state.height > originalHeight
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
      if (!undoable.length) return;
      capped = false;
      redoable.push(clone(state));
      state = undoable.pop();
    },

    redo() {
      if (!redoable.length) return;
      capped = false;
      undoable.push(clone(state));
      state = redoable.pop();
    },

    // Whether closing the editor would lose something: the image is not as it
    // was opened. Compared with it, not with the history, which forgets.
    isDirty: () => !same(state, opened),

    /**
     * What saving writes: the size, the type, the label of the copy, and what
     * the canvas has to apply to the image to draw it.
     * @returns {{width: number, height: number, rotation: number, flipX: boolean, flipY: boolean, mimeType: string, label: string, quality?: number}}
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

module.exports = { createSession, LOSSY_QUALITY, HISTORY_LIMIT, MAX_SIZE };
