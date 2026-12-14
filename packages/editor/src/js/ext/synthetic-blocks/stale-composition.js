'use strict';

const { confirmDialog } = require('../confirm-dialog');

// A composed block changed since this editor opened the email (ADR 0027), by
// someone else or in another tab. The editor then holds a pair the email no
// longer stores, and the server refuses a save that brings it. Two halves:
//
// - each save tells the server whether every composed block it sends is one
//   the editor loaded or last saved (`composedBlocksAsLoaded`), so that the
//   refusal names that cause rather than a composition the writer never made.
//   The server reads it only once it has refused, to pick the message;
// - on that refusal the editor offers to reload. It holds nothing back: the
//   next Save is sent as usual, and goes through once the stale block is gone.

const {
  judgedComposedPairsOf,
} = require('../../../../../shared/synthetic-block-walk.js');
const { SAVE_ERROR_KEYS } = require('./save-error.js');

const STALE_CODE = 'BLOCK_BUILDER_STALE';

// Behind an object, so that a test can stand in for the reload.
const page = {
  reload() {
    window.location.reload();
  },
};

const refusalCodeOf = (jqXHR) =>
  (jqXHR && jqXHR.responseJSON && jqXHR.responseJSON.message) || null;

/**
 * What the save command asks about the composed blocks of the open email.
 *
 * The pairs are the ones the server's gate judges (shared/synthetic-block-walk.js):
 * an empty composed block counts on neither side.
 *
 * @param {Object} viewModel the editor, for its translations
 * @param {Object} loadedData the content model as the editor loaded it
 * @returns {Object}
 */
function staleComposition(viewModel, loadedData) {
  let loaded = new Set(judgedComposedPairsOf(loadedData));

  return {
    /** Whether every composed block of `data` is one loaded or last saved. */
    asLoaded(data) {
      return judgedComposedPairsOf(data).every((pair) => loaded.has(pair));
    },
    /** `data` was stored: its composed blocks are what the email holds now. */
    saved(data) {
      loaded = new Set(judgedComposedPairsOf(data));
    },
    /** Offers to reload on a stale refusal and says so; leaves any other. */
    refused(jqXHR) {
      if (refusalCodeOf(jqXHR) !== STALE_CODE) return false;
      confirmDialog(viewModel.t(SAVE_ERROR_KEYS[STALE_CODE]), {
        t: viewModel.t,
        tone: 'default',
        confirmLabel: viewModel.t('confirm-dialog-reload'),
      }).then((agreed) => {
        if (agreed) page.reload();
      });
      return true;
    },
  };
}

module.exports = { staleComposition, page };
