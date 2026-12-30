'use strict';

const { normalizeComment } = require('./comments-api.js');
const { createCommentDraft } = require('./comments-draft.js');
const {
  isUnresolved,
  countByBlock,
  mergeComments,
  applyHeldBack,
  sameList,
  sameObjects,
} = require('./comments-list.js');

/**
 * The comments' state (ADR 0020), out of any component: Knockout observables
 * without DOM, which the comments panel renders and the canvas pieces read
 * (the markers rail, the block tool, the quality control's "Add a comment",
 * the counter of the panel button).
 *
 * - The counters load at start, panel closed; the list loads at each opening.
 * - While the panel is open and the tab visible, the list refreshes every 30
 *   seconds, one request at a time. A comment that changed takes its new
 *   version at its place; the others stay as they are, so a view draws again
 *   only what changed. A reply or a deletion applies at once; new root
 *   comments wait behind a pill until the user shows them. A comment the user
 *   is replying to or editing stays as it is until that input closes or the
 *   user shows the new ones. A refresh sent before one of the user's own
 *   changes, or before a load, is dropped.
 * - A load that fails, or a refresh refused, sets `loadFailed`, which the
 *   panel says: in place of the list when none loaded, above the list shown
 *   when it no longer updates. A refused refresh stops refreshing until a
 *   load succeeds. After a failed first load, the refresh retries in the
 *   background: the panel stays on its error, only « Réessayer » shows that
 *   it loads.
 * - The list shown is the one of the draft's target (comments-draft.js): the
 *   whole email, or one block.
 */

const REFRESH_MS = 30 * 1000;
// The session ended or the access went: refreshing again is pointless.
const isRefusal = (error) => error && [401, 403].includes(error.status);

/**
 * @param {Object} ko - knockout
 * @param {Object} options
 * @param {Object} options.api - list(), counts(), unresolvedCount(): promises
 * @param {Function} options.isOpen - observable, the panel is open
 * @param {Function} options.selection - observable, the selected block
 * @param {Function} [options.isPageHidden] - the browser tab is hidden
 * @param {Object} [options.timers] - every(fn, ms) / stop(id)
 */
function createCommentsStore(
  ko,
  {
    api,
    isOpen,
    selection,
    isPageHidden = () => document.hidden,
    // Not keyed `setInterval`: the build would name the arrow after its key
    // and call the browser's timer on another `this`, which it refuses.
    timers = {
      every: (fn, ms) => setInterval(fn, ms),
      stop: (id) => clearInterval(id),
    },
  }
) {
  const comments = ko.observableArray([]);
  const pending = ko.observableArray([]);
  // false before the first load, 'loading' while it runs, 'error' when it
  // failed, then the number of comments.
  const status = ko.observable(false);
  // The list loaded once: the counters come from it from then on.
  const listLoaded = ko.observable(false);
  const loadFailed = ko.observable(false);
  const serverCounts = ko.observable({});
  const serverUnresolved = ko.observable(0);
  const draft = createCommentDraft(ko, { selection });
  // The comment the user is replying to, and the one they are editing.
  const replyingTo = ko.observable(null);
  const editingComment = ko.observable(null);
  let interval = null;
  let inFlight = false;
  // Bumped by every change the user makes: a list asked before one may miss
  // it.
  let changes = 0;
  // Bumped by every load: an answer to an older one is out of date.
  let loads = 0;
  let loading = false;
  // What the server said of a protected comment, applied once it is not.
  let heldBack = new Map();
  let disposed = false;

  const protectedIds = ko.pureComputed(
    () =>
      new Set(
        [replyingTo(), editingComment()].filter(Boolean).map((c) => c._id)
      )
  );

  // Every comment known, those held behind the pill included.
  const allComments = ko.pureComputed(() => comments().concat(pending()));

  const unresolvedCount = ko.pureComputed(() =>
    listLoaded()
      ? allComments().filter(isUnresolved).length
      : serverUnresolved()
  );

  // Per block, from the list once loaded.
  const counts = ko.pureComputed(() =>
    listLoaded() ? countByBlock(allComments()) : serverCounts()
  );

  function start() {
    api.counts().then(
      (value) => disposed || serverCounts(value || {}),
      () => {}
    );
    api.unresolvedCount().then(
      (value) => disposed || serverUnresolved(value || 0),
      () => {}
    );
  }

  function failed(error) {
    if (isRefusal(error)) stopRefreshing();
    loadFailed(true);
  }

  // The server's list over the comments shown, the protected ones kept.
  function merge(items, { showAll = false } = {}) {
    const merged = mergeComments(comments(), items, protectedIds());
    heldBack = merged.heldBack;
    const shown = showAll ? merged.shown.concat(merged.waiting) : merged.shown;
    if (!sameObjects(shown, comments())) comments(shown);
    const waiting = showAll ? [] : merged.waiting;
    if (!sameList(waiting, pending())) pending(waiting);
  }

  // What was held back of comments no longer protected applies now.
  function release(ids) {
    const gone = ids.filter((id) => heldBack.has(id));
    if (!gone.length) return;
    comments(applyHeldBack(comments(), heldBack, gone));
    pending(applyHeldBack(pending(), heldBack, gone));
    gone.forEach((id) => heldBack.delete(id));
  }

  // `background`: the refresh retrying a failed first load; the panel keeps
  // its error, with « Réessayer » in place, rather than blink to loading.
  function load({ background = false } = {}) {
    const sent = ++loads;
    const changesAtSend = changes;
    loading = true;
    // Reopened: the list shown stays while it reloads.
    if (!listLoaded() && !background) status('loading');
    return api.list().then(
      (items) => {
        // Disposed, or overtaken by a newer load: that one answers.
        if (disposed || sent !== loads) return undefined;
        // The user changed something meanwhile: this list may miss it.
        if (changesAtSend !== changes) return load({ background });
        loading = false;
        merge(items || [], { showAll: true });
        listLoaded(true);
        loadFailed(false);
        status(comments().length);
        // A refused refresh stopped refreshing: a load that succeeds resumes.
        if (isOpen()) startRefreshing();
        return undefined;
      },
      (error) => {
        if (disposed || sent !== loads) return;
        loading = false;
        // The list shown stays; without one, the panel offers to retry.
        status(listLoaded() ? comments().length : 'error');
        failed(error);
        throw error;
      }
    );
  }

  function refresh() {
    if (disposed || inFlight || loading || isPageHidden()) {
      return Promise.resolve();
    }
    // Never loaded: nothing to hold new comments behind.
    if (!listLoaded()) return load({ background: true }).catch(() => {});
    const sent = changes;
    const sentLoads = loads;
    inFlight = true;
    return api.list().then(
      (items) => {
        inFlight = false;
        const current = sent === changes && sentLoads === loads;
        if (!disposed && isOpen() && current) merge(items || []);
      },
      (error) => {
        inFlight = false;
        if (!disposed && isRefusal(error)) failed(error);
      }
    );
  }

  function startRefreshing() {
    if (interval) return;
    interval = timers.every(refresh, REFRESH_MS);
  }

  function stopRefreshing() {
    if (!interval) return;
    timers.stop(interval);
    interval = null;
  }

  const openSub = isOpen.subscribe((open) => {
    if (open) {
      load().catch(() => {});
      startRefreshing();
    } else {
      stopRefreshing();
    }
  });

  // A reply or an edit closed: what the server said of its comment applies.
  const protectedSub = protectedIds.subscribe((ids) =>
    release(Array.from(heldBack.keys()).filter((id) => !ids.has(id)))
  );

  function upsert(comment) {
    changes++;
    const next = normalizeComment(comment);
    // The user's version is the latest one.
    heldBack.delete(next._id);
    const index = comments().findIndex((c) => c._id === next._id);
    if (index === -1) comments.push(next);
    else comments.splice(index, 1, next);
    pending.remove((c) => c._id === next._id);
    return next;
  }

  return {
    ...draft,
    comments,
    pending,
    // The list loaded once: the counters come from it from then on.
    listLoaded,
    allComments,
    pendingCount: ko.pureComputed(() => pending().length),
    status,
    loadFailed,
    counts,
    unresolvedCount,
    replyingTo,
    editingComment,
    start,
    // By hand (« Réessayer », an opening): says it loads while no list is
    // shown.
    load: () => load(),
    refresh,
    // The held comments join the list, and what was held back of a comment
    // replied to or edited applies; on a block that misses one of them, the
    // list widens to the whole email.
    showNew() {
      if (!pending().length) return [];
      release(Array.from(heldBack.keys()));
      const shownNow = pending();
      comments(comments().concat(shownNow));
      pending([]);
      const elsewhere = (c) =>
        !c._parentComment && c.blockId !== draft.target();
      if (draft.target() && shownNow.some(elsewhere)) draft.setTarget(null);
      const isShown = (c) => c && comments().some((s) => s._id === c._id);
      if (replyingTo() && !isShown(replyingTo())) replyingTo(null);
      if (editingComment() && !isShown(editingComment())) editingComment(null);
      return shownNow;
    },
    // A comment the user posted or changed, as the server answered it.
    upsert,
    // A comment the user posted: the draft empties and the reply closes. The
    // target stays, so that the list still shows what was just posted.
    posted(comment) {
      const next = upsert(comment);
      draft.clearDraft();
      replyingTo(null);
      return next;
    },
    // A comment deleted, with its replies.
    remove(commentId) {
      changes++;
      heldBack.delete(commentId);
      const gone = (c) => c._id === commentId || c._parentComment === commentId;
      comments.remove(gone);
      pending.remove(gone);
    },
    dispose() {
      disposed = true;
      stopRefreshing();
      openSub.dispose();
      draft.dispose();
      protectedSub.dispose();
    },
  };
}

module.exports = { createCommentsStore, REFRESH_MS };
