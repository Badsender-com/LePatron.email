'use strict';

// The model of one editing session of the image editor (ADR 0033): plain data
// and plain functions, no canvas, so that everything the editor decides can be
// tested without drawing anything. The canvas module draws what this says.

// Formats that are re-encoded with a quality setting. Anything else is saved
// as a PNG, so that transparency survives the round trip.
const LOSSY_MIME_TYPES = ['image/jpeg', 'image/webp'];
const LOSSY_QUALITY = 0.85;

/**
 * @param {object} source what the session is opened on
 * @param {number} source.width natural width of the image, in px
 * @param {number} source.height natural height of the image, in px
 * @param {string} source.mimeType type of the file the image comes from
 * @param {string} source.label label the saved copy carries
 */
function createSession({ width, height, mimeType, label }) {
  const state = { width, height };

  return {
    state: () => ({ ...state }),

    // Whether closing the editor would lose something. Nothing changes the
    // image yet: the tools that do arrive with their own tickets.
    isDirty: () => false,

    /**
     * What saving writes: the size, the type, the label of the copy.
     * @returns {{width: number, height: number, mimeType: string, label: string, quality?: number}}
     */
    output() {
      const lossy = LOSSY_MIME_TYPES.includes(mimeType);
      return {
        width: state.width,
        height: state.height,
        mimeType: lossy ? mimeType : 'image/png',
        label,
        ...(lossy ? { quality: LOSSY_QUALITY } : {}),
      };
    },
  };
}

module.exports = { createSession, LOSSY_QUALITY };
