'use strict';

const {
  fitEmailReading,
} = require('../../../../../../shared/text-generation/email-reading-limits.js');
const { errorKey } = require('./errors');

/**
 * The steps of an action of the "analysis" family (ADR 0042): run, read the
 * result, run again. Once the email changes, the result is said to no longer
 * describe it: the user runs it again. A run that fails leaves the last result
 * to read. Nothing is ever written into the email: the session offers no apply
 * and no undo. What is asked comes from the action's definition
 * (ext/ai-panel/actions).
 *
 * `api.generate(route, body)` calls the text generation route; `editor` reads
 * the email (ext/ai-panel/editor-access.js).
 */

// Whether a mailbox reads any text of the email: nothing to simulate without.
const readsText = (reading) =>
  reading.blocks.some((block) => block.read && block.text);

/**
 * @param {{ definition: Object, target: Object, api: { generate: Function }, editor: Object }} params
 */
function createAnalysisSession({ definition, target, api, editor }) {
  // Every key present from the start: the panel makes this object reactive.
  const state = {
    action: definition.id,
    target,
    isLoading: false,
    error: null,
    result: null,
    // The subject of the email the result was made from: Apple's list line
    // shows it above the summary.
    subject: null,
    // The email changed since the result: it no longer describes it.
    stale: false,
    // The email was too long to be sent whole: the result is on its beginning.
    isCut: false,
  };
  // The reading the result was made from, to tell when the email changed.
  let readOn = null;
  const keyOf = (reading) => JSON.stringify(reading);

  function isStale() {
    return readOn !== null && keyOf(editor.emailReading()) !== readOn;
  }

  // Read the email again: once it changed, or when the panel shows again.
  function refresh() {
    state.stale = Boolean(state.result) && isStale();
  }

  return {
    state,
    isStale,
    refresh,
    recheck: refresh,
    async request() {
      if (state.isLoading) return;
      const read = editor.emailReading();
      const { reading, isCut } = fitEmailReading(read);
      if (!readsText(reading)) {
        state.error = definition.labels.empty;
        return;
      }
      state.error = null;
      state.isLoading = true;
      try {
        state.result = await api.generate(definition.route, {
          mailingId: editor.mailingId,
          reading,
        });
        readOn = keyOf(read);
        state.subject = read.subject || null;
        state.isCut = isCut;
      } catch (err) {
        state.error = errorKey(err);
      } finally {
        state.isLoading = false;
        // The email may have changed during the request.
        refresh();
      }
    },
  };
}

module.exports = { createAnalysisSession };
