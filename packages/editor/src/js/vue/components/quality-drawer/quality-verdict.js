'use strict';

/**
 * The card of the checks panel (ADR 0020, boards q2, q3), said the same way
 * by the card and to screen readers: ready, not ready with what blocks the
 * export (red, decision 6), not ready, or a check that could not run.
 *
 * It follows the rule of the rail badge (ext/quality/rail-badge.js): with
 * every check turned off there is no verdict; while the server's checks run
 * and nothing was found yet, none either. A result from before an edit keeps
 * what it said, its colour included; only a ready email can no longer be
 * claimed ready and takes the neutral look.
 *
 * @param {Object} state
 * @param {boolean} state.ready - the ready rule (ext/quality/quality-counts.js)
 * @param {number} state.issueCount - what is left to fix
 * @param {number} state.blockingCount - what of it blocks the export
 * @param {number} state.total - the checks of the run
 * @param {string} [state.remoteStatus] - the server's checks
 * @param {boolean} [state.stale] - the email changed since the run
 * @param {Function} t - the editor's translation
 * @returns {null|{ kind: string, icon: string, title: string, textKey: string }}
 */
function statusCardOf(
  { ready, issueCount, blockingCount, total, remoteStatus, stale = false },
  t
) {
  if (!total) return null;
  if (ready) {
    if (stale) {
      return {
        kind: 'stale',
        icon: 'lucide-check-circle',
        title: t('quality-stale-ready-title'),
        textKey: 'quality-ready-text',
      };
    }
    return {
      kind: 'ready',
      icon: 'lucide-check-circle',
      title: t('quality-ready-title'),
      textKey: 'quality-ready-text',
    };
  }
  if (!issueCount) {
    // Nothing found yet: the verdict waits for the server.
    if (remoteStatus === 'running') return null;
    return {
      kind: 'incomplete',
      icon: 'lucide-circle-slash',
      title: t('quality-not-run-title'),
      textKey: 'quality-not-run-text',
    };
  }
  // « Pas prêt : 3 points à corriger, dont 1 bloquant »: one or many each.
  const left = t(
    issueCount === 1 ? 'quality-not-ready-one' : 'quality-not-ready',
    { count: issueCount }
  );
  if (!blockingCount) {
    return {
      kind: 'todo',
      icon: 'lucide-triangle-alert',
      title: left,
      textKey: 'quality-not-ready-text',
    };
  }
  const one = blockingCount === 1;
  const blocking = t(
    one ? 'quality-blocking-suffix-one' : 'quality-blocking-suffix',
    { count: blockingCount }
  );
  return {
    kind: 'blocking',
    icon: 'lucide-lock',
    title: `${left}${blocking}`,
    textKey: one ? 'quality-blocking-text-one' : 'quality-blocking-text',
  };
}

module.exports = { statusCardOf };
