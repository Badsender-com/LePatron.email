'use strict';

const { errorKey } = require('./errors');

/**
 * The steps of an action of the "analysis" family (ADR 0042): run, read the
 * result, run again. Once the email changes, the result is said to no longer
 * describe it: the user runs it again. Nothing is ever written into the email: the session
 * offers no apply and no undo. What is asked comes from the action's
 * definition (ext/ai-panel/actions).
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
  };
  // The reading the result was made from, to tell when the email changed.
  let readOn = null;
  const keyOf = (reading) => JSON.stringify(reading);

  function isStale() {
    return readOn !== null && keyOf(editor.emailReading()) !== readOn;
  }

  // Read the email again: after an edit (the editor's history), or when the
  // panel shows again.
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
      const reading = editor.emailReading();
      if (!readsText(reading)) {
        state.error = 'text-generation-empty-email';
        return;
      }
      state.error = null;
      state.isLoading = true;
      try {
        state.result = await api.generate(definition.route, {
          mailingId: editor.mailingId,
          reading,
        });
        readOn = keyOf(reading);
        state.subject = reading.subject || null;
        state.stale = false;
      } catch (err) {
        state.error = errorKey(err);
        state.result = null;
      } finally {
        state.isLoading = false;
      }
    },
  };
}

module.exports = { createAnalysisSession };
