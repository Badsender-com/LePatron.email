'use strict';

/**
 * The list of comments (ADR 0020), without Knockout: what it counts, and how
 * the server's list joins the comments shown. Pure functions over arrays.
 */

const APPROVED = 'approved';
const SEVERITY_RANK = { info: 0, important: 1, blocking: 2 };

// What the list shows of a comment and the server may change. A key order
// that differs between a post's answer and the list is no change.
const SHOWN_FIELDS = [
  '_id',
  'updatedAt',
  'text',
  'resolved',
  'decision',
  'severity',
  'category',
  'blockId',
  '_parentComment',
];

const isRoot = (c) => !c._parentComment;
// Never a reply nor an approval, as the server counts them.
const isUnresolved = (c) => !c.resolved && isRoot(c) && c.decision !== APPROVED;

// Per block, `{ count, maxSeverity }`: never the whole email's comments.
function countByBlock(list) {
  const byBlock = {};
  list
    .filter((c) => c.blockId && isUnresolved(c))
    .forEach((c) => {
      const entry = byBlock[c.blockId] || { count: 0, maxSeverity: 'info' };
      entry.count += 1;
      if (SEVERITY_RANK[c.severity] > SEVERITY_RANK[entry.maxSeverity]) {
        entry.maxSeverity = c.severity;
      }
      byBlock[c.blockId] = entry;
    });
  return byBlock;
}

const sameComment = (a, b) => SHOWN_FIELDS.every((key) => a[key] === b[key]);

const sameList = (a, b) =>
  a.length === b.length && a.every((c, i) => sameComment(c, b[i]));

// The very same objects: a view has nothing to draw again.
const sameObjects = (a, b) =>
  a.length === b.length && a.every((c, i) => c === b[i]);

/**
 * The server's list over the comments shown: a changed comment takes its new
 * version at its place, a deleted one goes, a reply to a comment shown joins
 * it, a new comment waits. A protected comment (one the user is replying to
 * or editing) stays as it is, with its replies if it was deleted: what the
 * server says of it is held back until the protection ends.
 *
 * @param {Array} current - the comments shown
 * @param {Array} items - the server's list
 * @param {Set} protectedIds - the comments the user is replying to or editing
 * @returns {{ shown: Array, waiting: Array, heldBack: Map }} heldBack maps an
 *   id to its server version, or to null when the server deleted it
 */
function mergeComments(current, items, protectedIds) {
  const fresh = new Map(items.map((c) => [c._id, c]));
  const heldBack = new Map();
  current.forEach((c) => {
    if (!protectedIds.has(c._id)) return;
    const server = fresh.get(c._id);
    if (!server) heldBack.set(c._id, null);
    else if (!sameComment(c, server)) heldBack.set(c._id, server);
  });
  const keptGone = (c) =>
    heldBack.get(c._id) === null || heldBack.get(c._parentComment) === null;
  const next = [];
  current.forEach((c) => {
    const server = fresh.get(c._id);
    if (protectedIds.has(c._id) || (!server && keptGone(c))) next.push(c);
    else if (server) next.push(sameComment(c, server) ? c : server);
  });
  const shownIds = new Set(next.map((c) => c._id));
  const arrived = items.filter((c) => !shownIds.has(c._id));
  const replies = arrived.filter(
    (c) => !isRoot(c) && shownIds.has(c._parentComment)
  );
  return {
    shown: next.concat(replies),
    waiting: arrived.filter((c) => replies.indexOf(c) === -1),
    heldBack,
  };
}

/**
 * What the server said of the comments in `ids`, now applied: a deleted one
 * goes with its replies, a changed one takes its new version at its place.
 */
function applyHeldBack(list, heldBack, ids) {
  return ids.reduce((acc, id) => {
    const server = heldBack.get(id);
    if (server === null) {
      return acc.filter((c) => c._id !== id && c._parentComment !== id);
    }
    return acc.map((c) => (c._id === id && server ? server : c));
  }, list);
}

module.exports = {
  isUnresolved,
  countByBlock,
  mergeComments,
  applyHeldBack,
  sameComment,
  sameList,
  sameObjects,
};
