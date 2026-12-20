'use strict';

const { errorKey } = require('./errors');

/**
 * The steps of an action of the "analysis" family (ADR 0042): run, read the
 * result, run again. Nothing is ever written into the email: the session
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
  };

  return {
    state,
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
