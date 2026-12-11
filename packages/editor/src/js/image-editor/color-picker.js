'use strict';

// The colour picker the editor already has (ext/badsender-color-picker.js),
// offered to the image editor. That picker is created once, with the colours
// of the company's group as its swatches, by a plugin that has the view model
// and the group; the image editor has neither, so the plugin registers the
// picker here and the image editor asks for it (ADR 0033).
//
// Not registered until the colours have been had: a tool then falls back to
// the browser's own colour field rather than to nothing.

const { normalizeColor } = require('./color');

// What a tool is offered the first time it has no colour
const DEFAULT_COLOR = '#000000';
// the picker hides itself this long, in ms, after the mouse leaves it
const HIDE_DELAY = 2000;
// room between the control and the picker, in px
const GAP = 4;

let shared = null;

/**
 * @param {{show: Function}} picker the editor's colour picker
 */
function register(picker) {
  shared = picker;
}

function unregister() {
  shared = null;
}

const isAvailable = () => shared !== null;

/**
 * Opens the picker under a control, on the colour a tool has.
 * @param {object} options
 * @param {HTMLElement} options.anchor the control it opens from
 * @param {string|null} options.color the colour the tool has
 * @param {(color: string) => void} options.onChange called with each colour
 *   chosen, as `#rrggbb` (`#rrggbbaa` with an opacity)
 * @returns {boolean} whether there was a picker to open
 */
function open({ anchor, color, onChange }) {
  if (!shared) return false;
  const rect = anchor.getBoundingClientRect();
  shared.show(
    { left: rect.left, top: rect.bottom + GAP, hideDelay: HIDE_DELAY },
    normalizeColor(color) || DEFAULT_COLOR,
    (chosen) => {
      const normalized = normalizeColor(chosen);
      if (normalized) onChange(normalized);
    }
  );
  return true;
}

module.exports = { register, unregister, isAvailable, open };
