'use strict';

// The colours of the company, as the editor wears them (ADR 0033): the editor
// injects the brand as two CSS variables (`--v-primary-base`, `--v-accent-base`,
// mosaico-editor.pug), which is what a new text and a new shape start with, so
// that what a user adds is in the colours of their brand before they choose any.
// Not there (no brand, or a colour that is none), the tool has its own.

const { normalizeColor } = require('./color');

const read = (name) => {
  try {
    const value = window
      .getComputedStyle(document.documentElement)
      .getPropertyValue(name);
    return normalizeColor(value);
  } catch (error) {
    return null;
  }
};

/**
 * @returns {{primary: string|null, accent: string|null}} `#rrggbb` or nothing
 */
const brandColors = () => ({
  primary: read('--v-primary-base'),
  accent: read('--v-accent-base'),
});

module.exports = { brandColors };
