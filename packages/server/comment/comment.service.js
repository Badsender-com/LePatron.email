'use strict';

const mongoose = require('mongoose');
const { BadRequest, Forbidden, NotFound } = require('http-errors');

const { Comments, Mailings, Users } = require('../common/models.common.js');
const {
  COMMENT_CATEGORIES,
  COMMENT_SEVERITIES,
} = require('./comment.schema.js');
const approval = require('./comment-approval.js');
const ERROR_CODES = require('../constant/error-codes.js');
const permissions = require('../account/permissions.js');
const { CAPABILITIES } = require('../../shared/access/roles.js');
const logger = require('../utils/logger.js');

/**
 * Validate that a string is a valid MongoDB ObjectId
 * @param {string} id - The ID to validate
 * @param {string} fieldName - Name of the field for error message
 * @throws {BadRequest} If ID is not a valid ObjectId
 */
function validateObjectId(id, fieldName = 'ID') {
  if (!id || !mongoose.isValidObjectId(id)) {
    throw new BadRequest(
      ERROR_CODES.INVALID_OBJECT_ID || `Invalid ${fieldName}`
    );
  }
}

/**
 * Find a comment by ID and throw NotFound if it doesn't exist or is deleted.
 * Reusable guard used across update/delete/resolve/unresolve.
 */
async function getCommentOrThrow(commentId) {
  const comment = await Comments.findById(commentId);
  if (!comment || comment.isDeleted) {
    throw new NotFound(ERROR_CODES.COMMENT_NOT_FOUND);
  }
  return comment;
}

/**
 * Validate that all mentioned user IDs belong to the given company.
 * Deduplicates IDs before querying to avoid false mismatches when the
 * client sends duplicate IDs (MongoDB $in deduplicates server-side).
 */
async function validateMentions(mentions, userCompanyId) {
  if (!mentions || mentions.length === 0) return;
  const uniqueIds = [...new Set(mentions.map(String))];
  const found = await Users.find({
    _id: { $in: uniqueIds },
    _company: userCompanyId,
  });
  if (found.length !== uniqueIds.length) {
    throw new BadRequest(ERROR_CODES.MENTION_USER_NOT_IN_GROUP);
  }
}

module.exports = {
  createComment,
  getByMailing,
  getById,
  updateComment,
  deleteComment,
  resolveComment,
  unresolveComment,
  getBlockCommentCounts,
  getUnresolvedCountByMailing,
};

/**
 * Populate options for _author that always returns at least { id } even if the
 * user has been deleted (or is the admin who has no DB document).
 * This ensures the frontend can still compare author IDs correctly.
 */
const POPULATE_AUTHOR = {
  path: '_author',
  select: 'name email id',
  transform: (doc, id) => doc || { id: id.toString() },
};

/**
 * Verify user has access to a mailing
 * @param {string} mailingId - The mailing ID
 * @param {Object} user - The user object
 * @param {Object} [options]
 * @param {boolean} [options.full] - the whole email, for a block's place;
 *   otherwise only its template's company, read lightly: the editor lists
 *   the comments every 30 seconds while the panel is open (ADR 0020)
 * @returns {Object} The mailing with _wireframe populated
 * @throws {NotFound} If mailing doesn't exist
 * @throws {Forbidden} If user doesn't have access
 */
async function verifyMailingAccess(mailingId, user, { full = false } = {}) {
  const mailing = full
    ? await Mailings.findById(mailingId).populate('_wireframe', '_company')
    : await Mailings.findById(mailingId)
        .select('_wireframe')
        .populate('_wireframe', '_company')
        .lean();

  if (!mailing) {
    throw new NotFound(ERROR_CODES.MAILING_NOT_FOUND);
  }

  // A super admin reaches the mailings of every company, anyone else
  // those of its own company.
  if (!permissions.canAccessGroup(user, mailing._wireframe?._company)) {
    throw new Forbidden(ERROR_CODES.COMMENT_MAILING_ACCESS_DENIED);
  }

  return mailing;
}

/**
 * Create a new comment
 */
async function createComment({
  mailingId,
  user,
  blockId,
  text,
  category,
  severity,
  decision,
  parentCommentId,
  mentions,
}) {
  // Validate mailing exists and user has access
  const mailing = await verifyMailingAccess(mailingId, user, { full: true });

  const approving = approval.isApproval(decision);
  if (approving) {
    approval.assertCanApprove(user);
    await approval.assertNoOpenBlocking(mailingId);
  }

  // Validate parent comment if provided
  if (parentCommentId) {
    const parentComment = await Comments.findById(parentCommentId);
    if (
      !parentComment ||
      parentComment.isDeleted ||
      parentComment._mailing.toString() !== mailingId
    ) {
      throw new BadRequest(ERROR_CODES.COMMENT_INVALID_PARENT);
    }
    approval.assertTakesReply(parentComment);
  }

  // Validate mentions belong to the mailing's company
  const userCompanyId = permissions.groupIdOf(user);
  const mentionCompanyId = mailing._wireframe?._company || userCompanyId;
  await validateMentions(mentions, mentionCompanyId);

  // An approval is an event of the thread (ADR 0020): no type, no priority,
  // no block, whatever the request says.
  const targetBlockId = approving ? null : blockId;

  // Capture block snapshot if blockId provided
  let blockSnapshot = null;
  if (targetBlockId) {
    blockSnapshot = captureBlockSnapshot(mailing, targetBlockId);
  }

  const comment = await Comments.create({
    _mailing: mailingId,
    _company: mailing._wireframe?._company || userCompanyId,
    blockId: targetBlockId,
    blockSnapshot,
    text,
    category: (!approving && category) || COMMENT_CATEGORIES.GENERAL,
    severity: (!approving && severity) || COMMENT_SEVERITIES.INFO,
    decision: decision || null,
    _author: user._id || user.id,
    authorName: user.name,
    _parentComment: parentCommentId || null,
    mentions: mentions || [],
  });

  logger.log('Comment created', { commentId: comment._id, mailingId });

  // Re-fetch with lean() to avoid User virtuals accessing unpopulated _company
  return Comments.findById(comment._id).populate(POPULATE_AUTHOR).lean();
}

/**
 * Find comments for a mailing with filters
 */
async function getByMailing({
  mailingId,
  user,
  blockId,
  resolved,
  includeReplies = true,
}) {
  // Verify user has access to this mailing
  await verifyMailingAccess(mailingId, user);

  const query = {
    _mailing: mailingId,
    isDeleted: false,
  };

  if (blockId !== undefined) {
    query.blockId = blockId;
  }

  if (resolved !== undefined) {
    query.resolved = resolved;
  }

  if (!includeReplies) {
    query._parentComment = null;
  }

  const comments = await Comments.find(query)
    .populate(POPULATE_AUTHOR)
    .populate('_resolvedBy', 'name')
    .populate('mentions', 'name email')
    .sort({ createdAt: 1 })
    .lean(); // Use lean() to avoid User virtuals accessing unpopulated _company

  return comments;
}

/**
 * Find comment by ID with access verification
 * @param {string} commentId - The comment ID
 * @param {Object} user - The requesting user
 * @returns {Object} The comment
 * @throws {BadRequest} If commentId is invalid
 * @throws {NotFound} If comment doesn't exist
 * @throws {Forbidden} If user doesn't have access to the mailing
 */
async function getById(commentId, user) {
  validateObjectId(commentId, 'comment ID');

  const comment = await Comments.findById(commentId)
    .populate(POPULATE_AUTHOR)
    .populate('_resolvedBy', 'name')
    .populate('mentions', 'name email')
    .lean(); // Use lean() to avoid User virtuals accessing unpopulated _company

  if (!comment || comment.isDeleted) {
    throw new NotFound(ERROR_CODES.COMMENT_NOT_FOUND);
  }

  // Verify user has access to the mailing this comment belongs to
  await verifyMailingAccess(comment._mailing, user);

  return comment;
}

/**
 * Update a comment (text, category, severity)
 */
async function updateComment({ commentId, user, updates }) {
  const comment = await getCommentOrThrow(commentId);

  // Only the author can update their own comment
  const userId = user._id || user.id;
  if (comment._author.toString() !== userId.toString()) {
    throw new Forbidden(ERROR_CODES.COMMENT_ACCESS_DENIED);
  }

  // An approval has no type and no priority (ADR 0020): only its text changes.
  approval.assertApprovalUpdate(comment, user, updates);

  const allowedFields = ['text', 'category', 'severity'];
  const updateData = {};

  for (const field of allowedFields) {
    if (updates[field] !== undefined) {
      updateData[field] = updates[field];
    }
  }

  // Handle mentions update — validate against the mailing's company
  if (updates.mentions !== undefined) {
    const companyId = permissions.can(user, CAPABILITIES.PLATFORM_MANAGE)
      ? comment._company
      : permissions.groupIdOf(user);
    await validateMentions(updates.mentions, companyId);
    updateData.mentions = updates.mentions;
  }

  const updatedComment = await Comments.findByIdAndUpdate(
    commentId,
    { $set: updateData },
    { new: true }
  )
    .populate(POPULATE_AUTHOR)
    .populate('_resolvedBy', 'name')
    .populate('mentions', 'name email')
    .lean(); // Use lean() to avoid User virtuals accessing unpopulated _company

  logger.log('Comment updated', { commentId });

  return updatedComment;
}

/**
 * Delete a comment (soft delete with cascade)
 */
async function deleteComment({ commentId, user }) {
  const comment = await getCommentOrThrow(commentId);

  // The author, or whoever moderates the comments of the mailing's group: its
  // company admin, a super admin (ADR 0002, amended).
  const userId = user._id || user.id;
  const isAuthor = comment._author.toString() === userId.toString();
  const canModerate = permissions.canModerateComments(user, comment._company);

  if (!isAuthor && !canModerate) {
    throw new Forbidden(ERROR_CODES.COMMENT_ACCESS_DENIED);
  }

  // Cascade delete: delete comment and all its replies
  await Comments.deleteWithReplies(commentId);

  logger.log('Comment deleted (cascade)', { commentId, deletedBy: userId });

  return { success: true, deletedId: commentId };
}

/**
 * Mark a comment as resolved
 * @param {string} commentId - The comment ID
 * @param {Object} user - The requesting user
 * @throws {BadRequest} If commentId is invalid or comment already resolved
 * @throws {NotFound} If comment doesn't exist
 * @throws {Forbidden} If user doesn't have access to the mailing
 */
async function resolveComment({ commentId, user }) {
  validateObjectId(commentId, 'comment ID');

  const comment = await getCommentOrThrow(commentId);

  // Verify user has access to the mailing this comment belongs to
  await verifyMailingAccess(comment._mailing, user);

  // An approval is an event, not a comment to resolve (ADR 0020).
  approval.assertNotApproval(comment);

  if (comment.resolved) {
    throw new BadRequest(ERROR_CODES.COMMENT_ALREADY_RESOLVED);
  }

  const updatedComment = await Comments.findByIdAndUpdate(
    commentId,
    {
      $set: {
        resolved: true,
        _resolvedBy: user._id || user.id,
        resolvedAt: new Date(),
      },
    },
    { new: true }
  )
    .populate(POPULATE_AUTHOR)
    .populate('_resolvedBy', 'name')
    .lean(); // Use lean() to avoid User virtuals accessing unpopulated _company

  logger.log('Comment resolved', {
    commentId,
    resolvedBy: user._id || user.id,
  });

  return updatedComment;
}

/**
 * Mark a comment as unresolved (reopen)
 * @param {string} commentId - The comment ID
 * @param {Object} user - The requesting user
 * @throws {BadRequest} If commentId is invalid or comment not resolved
 * @throws {NotFound} If comment doesn't exist
 * @throws {Forbidden} If user doesn't have access to the mailing
 */
async function unresolveComment({ commentId, user }) {
  validateObjectId(commentId, 'comment ID');

  const comment = await Comments.findById(commentId);

  if (!comment || comment.isDeleted) {
    throw new NotFound(ERROR_CODES.COMMENT_NOT_FOUND);
  }

  // Verify user has access to the mailing this comment belongs to
  await verifyMailingAccess(comment._mailing, user);

  // An approval is an event, not a comment to resolve (ADR 0020).
  approval.assertNotApproval(comment);

  if (!comment.resolved) {
    throw new BadRequest(ERROR_CODES.COMMENT_NOT_RESOLVED);
  }

  const updatedComment = await Comments.findByIdAndUpdate(
    commentId,
    {
      $set: {
        resolved: false,
        _resolvedBy: null,
        resolvedAt: null,
      },
    },
    { new: true }
  )
    .populate(POPULATE_AUTHOR)
    .populate('_resolvedBy', 'name')
    .lean();

  logger.log('Comment unresolved', {
    commentId,
    unresolvedBy: user._id || user.id,
  });

  return updatedComment;
}

/**
 * Get comment counts per block for a mailing
 * Returns object with blockId as key and { count, maxSeverity } as value
 */
async function getBlockCommentCounts(mailingId, user) {
  // Verify user has access to this mailing
  await verifyMailingAccess(mailingId, user);

  const results = await Comments.getBlockCommentCounts(mailingId);

  // Transform array to object for easier access
  const counts = {};
  for (const result of results) {
    if (result._id) {
      // Determine max severity
      let maxSeverity = 'info';
      if (result.hasBlocking) maxSeverity = 'blocking';
      else if (result.hasImportant) maxSeverity = 'important';

      counts[result._id] = {
        count: result.count,
        maxSeverity: maxSeverity,
      };
    }
  }

  return counts;
}

/**
 * Get total unresolved comment count for a mailing
 */
async function getUnresolvedCountByMailing(mailingId, user) {
  // Verify user has access to this mailing
  await verifyMailingAccess(mailingId, user);

  return Comments.countUnresolvedByMailing(mailingId);
}

/**
 * Capture block snapshot for comment
 */
function captureBlockSnapshot(mailing, blockId) {
  if (!blockId || !mailing.data) return null;

  const blocks = mailing.data?.mainBlocks?.blocks || [];
  const index = blocks.findIndex((b) => b.id === blockId);

  if (index === -1) return null;

  return {
    index,
    type: blocks[index].type,
    capturedAt: new Date(),
  };
}
