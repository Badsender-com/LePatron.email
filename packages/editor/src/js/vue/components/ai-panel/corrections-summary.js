'use strict';

const {
  isOpen,
  isAcceptable,
  isOpenRewrite,
} = require('./ai-corrections-state');

/**
 * What the end of a correction says (board a5) and the main buttons of the
 * panel's foot (boards a4, a5), from the session's state alone (ADR 0011,
 * ADR 0020); ai-corrections-steps.js draws them. `t(key, params)` translates.
 */

// Everything answered once the analysis is over, unless the user asked to
// see the list again (« Revoir les corrections »).
const summaryShown = (state, reviewing) =>
  Boolean(
    state.done &&
      state.corrections.length > 0 &&
      !state.corrections.some(isOpen) &&
      !reviewing
  );

const counted = (rows) => rows.filter(([, count]) => count > 0);

/**
 * What became of the corrections, those set aside while placing them among
 * them, and what the analysis did not read.
 * @returns {{ done: Array<[string, number]>, unread: Array<[string, number]> }}
 *   rows of [key of the language files, count]
 */
function tallyOf(state) {
  const count = (status) =>
    state.corrections.filter((c) => c.status === status).length;
  const leftOut = state.leftOut || {};
  const { progress } = state;
  // Blocks never analysed: the analysis was stopped before them.
  const notAnalysed = progress ? progress.total - progress.done : 0;
  return {
    done: counted([
      ['ai-panel-tally-accepted', count('accepted')],
      ['ai-panel-tally-ignored', count('ignored')],
      ['ai-panel-tally-stale', count('stale')],
      ['ai-panel-tally-dropped', state.dropped || 0],
    ]),
    unread: counted([
      ['ai-panel-tally-sample', leftOut.sample || 0],
      ['ai-panel-tally-too-long', state.tooLong || 0],
      ['ai-panel-tally-not-analysed', notAnalysed],
      ['ai-panel-tally-failed', state.failedBlocks.length],
    ]),
  };
}

// Blocks the analysis read, those that failed left out.
function blocksReadOf(state) {
  const done = state.progress ? state.progress.done : 0;
  return Math.max(0, done - state.failedBlocks.length);
}

// What the analysis read (board a5): « 3 blocs, 27 champs relus » on the
// whole email, the fields alone on a field or a block. Nothing read has its
// own key: French says « 0 champ relu », English « 0 fields read ».
function readSummaryOf(state, tCount) {
  const said = (key, count) => tCount(count === 0 ? `${key}-zero` : key, count);
  const fields = said('ai-panel-fields-read', state.fieldsRead || 0);
  if (!state.progress) return fields;
  return `${said('ai-panel-blocks-count', blocksReadOf(state))}, ${fields}`;
}

/**
 * The main buttons, [{ id, label, primary? }]. « Tout accepter (N) » from two
 * corrections to accept: for one, it would repeat its « Accepter ». It leaves
 * the rewrites out, and says so. After an error with no correction, nothing:
 * « Relancer l'analyse » is in the steps.
 * @param {Object} state the session's state
 * @param {{ summary: boolean, t: Function }} options summary: it is shown
 */
function footerOf(state, { summary, t }) {
  const acceptable = state.corrections.filter(isAcceptable).length;
  const rewrites = state.corrections.filter(isOpenRewrite).length;
  const acceptAll = acceptable > 1 && {
    id: 'accept-all',
    label: rewrites
      ? t('ai-panel-accept-all-but-rewrites')
      : t('ai-panel-accept-all-count', { count: acceptable }),
    primary: true,
  };
  if (state.isLoading) {
    const stop = state.progress &&
      !state.stopped && { id: 'stop', label: t('ai-panel-correction-stop') };
    return [stop, acceptAll].filter(Boolean);
  }
  if (acceptAll) return [acceptAll];
  if (state.error && !state.corrections.length) return [];
  const done = { id: 'done', label: t('ai-panel-done'), primary: true };
  if (summary) return [{ id: 'review', label: t('ai-panel-review') }, done];
  return [done];
}

module.exports = {
  summaryShown,
  tallyOf,
  blocksReadOf,
  readSummaryOf,
  footerOf,
};
