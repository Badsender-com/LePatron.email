'use strict';

// A composed block someone else changed while this editor had the email open
// (ADR 0027). The editor then holds a pair the email no longer stores, and the
// server refuses every save that brings it. Two halves:
//
// - each save tells the server whether every composed block it sends is one
//   the editor loaded or last saved (`composedBlocksAsLoaded`), so that the
//   refusal names that cause rather than a composition the writer never made.
//   The server reads it only once it has refused, to pick the message;
// - on that refusal the editor offers to reload, and sends nothing more until
//   it is reloaded: every save would be refused the same way.

const { BLOCK_BUILDER_BLOCK } = require('./block-types.js');
const { SAVE_ERROR_KEYS } = require('./save-error.js');

const STALE_CODE = 'BLOCK_BUILDER_STALE';

// Behind an object, so that a test can stand in for the reload.
const page = {
  reload() {
    window.location.reload();
  },
};

const textOf = (value) => (typeof value === 'string' ? value : '');

/**
 * The markup-and-state pair of every composed block of a content model, keyed
 * as the server keys a stored pair (synthetic-block-guard.js): top-level
 * containers only, a missing half read as ''.
 *
 * @param {Object} data the content model
 * @returns {Array<string>}
 */
function composedPairsOf(data) {
  if (!data || typeof data !== 'object') return [];
  const { type, htmlProperty, stateProperty } = BLOCK_BUILDER_BLOCK;
  return Object.values(data)
    .filter((container) => container && Array.isArray(container.blocks))
    .flatMap((container) => container.blocks)
    .filter((block) => block && block.type === type)
    .map((block) =>
      JSON.stringify([textOf(block[htmlProperty]), textOf(block[stateProperty])])
    );
}

const refusalCodeOf = (jqXHR) =>
  (jqXHR && jqXHR.responseJSON && jqXHR.responseJSON.message) || null;

/**
 * What the save command asks about the composed blocks of the open email.
 *
 * @param {Object} viewModel the editor, for its translations
 * @param {Object} loadedData the content model as the editor loaded it
 * @returns {Object}
 */
function staleComposition(viewModel, loadedData) {
  let loaded = new Set(composedPairsOf(loadedData));
  let stale = false;

  const offerReload = () => {
    if (window.confirm(viewModel.t(SAVE_ERROR_KEYS[STALE_CODE]))) {
      page.reload();
    }
  };

  return {
    /** Whether every composed block of `data` is one loaded or last saved. */
    asLoaded(data) {
      return composedPairsOf(data).every((pair) => loaded.has(pair));
    },
    /** `data` was stored: its composed blocks are what the email holds now. */
    saved(data) {
      loaded = new Set(composedPairsOf(data));
    },
    /** Handles a stale refusal and says so; leaves any other to the caller. */
    refused(jqXHR) {
      if (refusalCodeOf(jqXHR) !== STALE_CODE) return false;
      stale = true;
      offerReload();
      return true;
    },
    /** Once stale, offers to reload instead of sending a save. */
    holdsSave() {
      if (!stale) return false;
      offerReload();
      return true;
    },
  };
}

module.exports = { staleComposition, page };
