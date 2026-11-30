'use strict';

const {
  reconstructMentionsForStorage,
  extractMentionIds,
} = require('../comments-utils.js');

/**
 * What the comments panel writes, on the view model (ADR 0020): the draft
 * on its target, an approval, a reply, an edit. Mentions are shown
 * « @Name » while written and stored « @[Name](id) ». Each resolves to
 * whether it was written; what was written stays when it was not.
 *
 * @param {Object} viewModel
 * @param {Object} options
 * @param {Object} options.store - the comments' store
 * @param {Object} options.actions - ext/comments/comments-actions.js
 */
function installCommentsWriting(viewModel, { store, actions }) {
  const mentionsOf = function (text, tracked) {
    return {
      text: reconstructMentionsForStorage(text, tracked),
      mentions: extractMentionIds(text, tracked),
    };
  };

  /**
   * Posts the draft on its target. Resolves to whether it was posted; the
   * draft stays when it was not.
   *
   * Approving never takes the draft: the approval says « Bon pour envoi »,
   * on the whole email, and the draft stays in its field (ADR 0020).
   */
  viewModel.createComment = function (decision) {
    if (decision === 'approved') return approve();
    const text = viewModel.newCommentText().trim();
    if (!text) {
      viewModel.notifier.error(viewModel.t('comments-text-required'));
      return Promise.resolve(false);
    }
    const written = mentionsOf(text, viewModel.trackedMentions());
    return actions
      .create({
        text: written.text,
        mentions: written.mentions,
        category: viewModel.newCommentCategory(),
        severity: viewModel.newCommentSeverity(),
        decision: typeof decision === 'string' ? decision : null,
        blockId: store.target(),
      })
      .then(
        function () {
          store.clearDraft();
          // The next comment follows the selection again.
          store.followSelection();
          viewModel.trackedMentions.removeAll();
          return true;
        },
        function () {
          return false;
        }
      );
  };

  // An approval has neither type, priority nor block (ADR 0020).
  const approve = function () {
    return actions
      .create({
        text: viewModel.t('comments-decision-approve-default-text'),
        mentions: [],
        category: 'general',
        severity: 'info',
        decision: 'approved',
        blockId: null,
      })
      .then(
        () => true,
        () => false
      );
  };

  // A reply is on its comment's block, and only says something.
  viewModel.replyToComment = function (parent, text, tracked) {
    const written = mentionsOf(text.trim(), tracked || []);
    if (!written.text) {
      viewModel.notifier.error(viewModel.t('comments-text-required'));
      return Promise.resolve(false);
    }
    return actions
      .create({
        text: written.text,
        mentions: written.mentions,
        category: 'general',
        severity: 'info',
        blockId: parent.blockId || null,
        parentCommentId: parent._id,
      })
      .then(
        () => true,
        () => false
      );
  };

  viewModel.editComment = function (comment, text, tracked) {
    const written = mentionsOf(text.trim(), tracked || []);
    if (!written.text) {
      viewModel.notifier.error(viewModel.t('comments-text-required'));
      return Promise.resolve(false);
    }
    return actions.update(comment, written.text, written.mentions).then(
      () => true,
      () => false
    );
  };
}

module.exports = { installCommentsWriting };
