'use strict';

/**
 * The badges of the panel rail (ADR 0020, decision 6), each said in words:
 * `{ kind, count?, labelKey, params?, stale? }`. `kind` picks the look:
 * the quality control counts all that is left to fix, in red when something
 * blocks and in yellow otherwise, the accent counts the comments, a green tick says ready, the grey ones the states the
 * board does not draw.
 */

// The checks that could not run, or were cancelled: never judged.
const notRun = (count) => ({
  kind: 'incomplete',
  labelKey: count === 1 ? 'panel-rail-not-run-one' : 'panel-rail-not-run',
  params: { count },
});

// The verdict of the last run, fresh or not.
function verdictOf({
  blockingCount,
  issueCount,
  ready,
  ranCount,
  total,
  remoteStatus,
}) {
  if (blockingCount > 0) {
    return {
      kind: 'blocking',
      count: issueCount,
      labelKey:
        blockingCount === 1 ? 'panel-rail-blocking-one' : 'panel-rail-blocking',
      params: { count: issueCount, blocking: blockingCount },
    };
  }
  if (issueCount > 0) {
    return {
      kind: 'warning',
      count: issueCount,
      labelKey: '__count__ issues',
      params: { count: issueCount },
    };
  }
  if (ready) return { kind: 'ready', labelKey: 'panel-rail-ready' };
  // Nothing found yet, the server's checks still awaited.
  if (remoteStatus === 'running') {
    return { kind: 'running', labelKey: 'Running…' };
  }
  // Nothing to fix, but a check could not run: no green tick.
  return notRun(total - ranCount);
}

/**
 * The badge of « Tester l'email ». After an edit (status 'stale'), nothing is
 * erased until the checks run again (ADR 0020, decision A): a count keeps its
 * colour, the re-run arrow in place of the number; a ready email can no longer
 * be claimed ready and takes the neutral look.
 *
 * @param {Object} state - the quality review's observables, unwrapped
 * @returns {null|Object} what the badge shows, and how it is said
 */
function railBadgeOf({
  status,
  blockingCount,
  issueCount,
  ready,
  ranCount,
  total,
  remoteStatus = 'idle',
}) {
  if (status === 'running') return { kind: 'running', labelKey: 'Running…' };
  if (status !== 'done' && status !== 'stale') return null;
  // Every check turned off: nothing was judged, there is no verdict.
  if (!total) return null;
  const verdict = verdictOf({
    blockingCount,
    issueCount,
    ready,
    ranCount,
    total,
    remoteStatus,
  });
  const stale = status === 'stale';
  if (!stale || verdict.kind === 'running') return { ...verdict, stale: false };
  const keepsColour = verdict.kind === 'blocking' || verdict.kind === 'warning';
  return { ...verdict, kind: keepsColour ? verdict.kind : 'stale', stale };
}

/** The comments' badge: the unresolved comments, with the accent. */
function commentsBadgeOf(count) {
  if (!(count > 0)) return null;
  return {
    kind: 'volume',
    count,
    labelKey:
      count === 1 ? 'panel-rail-unresolved-one' : 'panel-rail-unresolved',
    params: { count },
  };
}

/**
 * A badge in words, for its button's accessible name and its tooltip; a stale
 * one adds that its results predate the last changes.
 */
function railBadgeText(t, badge) {
  if (!badge) return '';
  const label = t(badge.labelKey, badge.params || {});
  return badge.stale ? `${label} · ${t('panel-rail-stale')}` : label;
}

// What the templates read: the badge, its number as drawn, its words.
function forTemplate(t, badge) {
  if (!badge) return null;
  return {
    ...badge,
    shown: badge.count > 99 ? '99+' : String(badge.count),
    text: railBadgeText(t, badge),
  };
}

/** The badge of « Tester l'email » as a Knockout computed. */
function createRailBadge(ko, quality, t) {
  return ko.pureComputed(() =>
    forTemplate(
      t,
      railBadgeOf({
        status: quality.status(),
        blockingCount: quality.blockingCount(),
        issueCount: quality.issueCount(),
        ready: quality.ready(),
        ranCount: quality.ranCount(),
        total: quality.checks().length,
        remoteStatus: quality.remoteStatus(),
      })
    )
  );
}

/** The comments' badge as a Knockout computed, over their unresolved count. */
function createCommentsBadge(ko, unresolvedCount, t) {
  return ko.pureComputed(() =>
    forTemplate(t, commentsBadgeOf(unresolvedCount()))
  );
}

module.exports = {
  railBadgeOf,
  railBadgeText,
  commentsBadgeOf,
  createRailBadge,
  createCommentsBadge,
};
