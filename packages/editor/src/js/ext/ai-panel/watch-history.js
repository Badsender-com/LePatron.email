'use strict';

const ko = require('knockout');

/**
 * Calls back after each step of the undo stack: an edit, an undo, a redo. The
 * stack counts a step before it has written all of it: the callback waits for
 * the end.
 *
 * @param {{ undoCount: Function, redoCount: Function }} viewModel
 * @param {Function} callback
 * @returns {Function} stops watching
 */
function watchHistory({ undoCount, redoCount }, callback) {
  let isWaiting = false;
  let isStopped = false;
  const later = () => {
    if (isWaiting) return;
    isWaiting = true;
    Promise.resolve().then(() => {
      isWaiting = false;
      if (!isStopped) callback();
    });
  };
  const subscriptions = [undoCount, redoCount]
    .filter(ko.isSubscribable)
    .map((count) => count.subscribe(later));
  return () => {
    isStopped = true;
    subscriptions.forEach((s) => s.dispose());
  };
}

module.exports = { watchHistory };
