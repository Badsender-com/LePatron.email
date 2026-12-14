'use strict';

/**
 * The comment being written (ADR 0020): its target, its text, its priority
 * and its type. The target follows the canvas selection; the user may change
 * it until the next selection. It is not the filter of the list.
 */

const unwrap = (value) => (typeof value === 'function' ? value() : value);
const idOfBlock = (block) => (block ? unwrap(block.id) || null : null);

/**
 * @param {Object} ko - knockout
 * @param {Object} options
 * @param {Function} options.selection - observable, the selected block
 */
function createCommentDraft(ko, { selection }) {
  const target = ko.observable(null);
  const draftText = ko.observable('');
  const draftSeverity = ko.observable('info');
  const draftCategory = ko.observable('general');

  // A new selection in the canvas is the target, whatever was chosen before.
  const selectionSub = selection.subscribe((block) => target(idOfBlock(block)));

  return {
    target,
    draftText,
    draftSeverity,
    draftCategory,
    hasDraft: ko.pureComputed(() => draftText().trim() !== ''),
    setTarget(blockId) {
      target(blockId || null);
    },
    // Back to the block selected, as after posting a comment.
    followSelection() {
      target(idOfBlock(selection()));
    },
    // "Add a comment" of a quality finding: its block as the target, its text
    // after what the user was writing, its priority and type. Never posted.
    draftFromQuality(draft) {
      target(draft.blockId || null);
      const current = draftText().trim();
      draftText(current ? `${current}\n\n${draft.text}` : draft.text);
      if (draft.severity) draftSeverity(draft.severity);
      if (draft.category) draftCategory(draft.category);
    },
    clearDraft() {
      draftText('');
      draftSeverity('info');
      draftCategory('general');
    },
    dispose() {
      selectionSub.dispose();
    },
  };
}

module.exports = { createCommentDraft };
