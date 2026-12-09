'use strict';

const mongoose = require('mongoose');
const { Schema } = mongoose;
const { ObjectId } = Schema.Types;
const {
  UserModel,
  MailingModel,
  GroupModel,
  CommentModel,
} = require('../constant/model.names.js');

// Comment category enum
const COMMENT_CATEGORIES = Object.freeze({
  DESIGN: 'design',
  CONTENT: 'content',
  GENERAL: 'general',
});

// Comment severity enum
const COMMENT_SEVERITIES = Object.freeze({
  INFO: 'info',
  IMPORTANT: 'important',
  BLOCKING: 'blocking',
});

// Review decision enum — reviewer's concrete "validate" mechanism (see
// docs/plans/rbac-refonte.md section 3.4). null = a normal comment.
const COMMENT_DECISIONS = Object.freeze({
  APPROVED: 'approved',
  CHANGES_REQUESTED: 'changes_requested',
});

const BlockSnapshotSchema = new Schema(
  {
    index: { type: Number },
    type: { type: String },
    capturedAt: { type: Date, default: Date.now },
  },
  { _id: false }
);

const CommentSchema = new Schema(
  {
    // Reference to the mailing
    _mailing: {
      type: ObjectId,
      ref: MailingModel,
      required: true,
    },

    // Reference to the group (denormalized for efficient queries)
    _company: {
      type: ObjectId,
      ref: GroupModel,
      required: true,
    },

    // Block identification
    blockId: {
      type: String,
      required: false, // null = mailing-level comment
    },

    // Snapshot of block position at comment time (for deleted block handling)
    blockSnapshot: {
      type: BlockSnapshotSchema,
      required: false,
    },

    // Comment content
    text: {
      type: String,
      required: [true, 'Comment text is required'],
      maxlength: [5000, 'Comment text cannot exceed 5000 characters'],
    },

    // Category and severity
    category: {
      type: String,
      enum: Object.values(COMMENT_CATEGORIES),
      default: COMMENT_CATEGORIES.GENERAL,
    },
    severity: {
      type: String,
      enum: Object.values(COMMENT_SEVERITIES),
      default: COMMENT_SEVERITIES.INFO,
    },
    decision: {
      type: String,
      // Mongoose's enum validator rejects `null` unless it's explicitly
      // listed — required here since this field defaults to null.
      enum: [...Object.values(COMMENT_DECISIONS), null],
      default: null,
    },

    // Author
    _author: {
      type: ObjectId,
      ref: UserModel,
      required: true,
    },
    authorName: {
      type: String, // Denormalized for display even if user deleted
      required: true,
    },

    // Threading
    _parentComment: {
      type: ObjectId,
      ref: CommentModel,
      default: null,
    },

    // Resolution status
    resolved: {
      type: Boolean,
      default: false,
    },
    _resolvedBy: {
      type: ObjectId,
      ref: UserModel,
    },
    resolvedAt: {
      type: Date,
    },

    // Mentions (array of user IDs)
    mentions: [
      {
        type: ObjectId,
        ref: UserModel,
      },
    ],

    // Soft delete
    isDeleted: {
      type: Boolean,
      default: false,
    },
  },
  {
    timestamps: true,
    toJSON: { virtuals: true },
    toObject: { virtuals: true },
  }
);

// Compound indexes for common queries
CommentSchema.index({ _mailing: 1, blockId: 1 }); // getByMailing avec blockId
CommentSchema.index({ _mailing: 1, isDeleted: 1, resolved: 1 }); // getByMailing, aggregate, countDocuments
CommentSchema.index({ _company: 1, resolved: 1, createdAt: -1 }); // dashboard company (si utilisé ailleurs)
// Activity page: the users who wrote a comment or a decision in a month, the
// deleted ones left out, read from the index alone (ADR 0030).
CommentSchema.index({ _company: 1, createdAt: 1, _author: 1, isDeleted: 1 });
CommentSchema.index({ _parentComment: 1, createdAt: 1 }); // deleteWithReplies + chargement des replies

// Virtual for checking if this is a root comment (not a reply)
CommentSchema.virtual('isRootComment').get(function () {
  return this._parentComment === null;
});

// What every unresolved counter counts: the root comments left open, never a
// reply nor an approval (ADR 0020). `$ne` keeps the comments stored before
// decisions existed, and the requests for changes. One copy, read by the
// counters of the editor, the rail and the email listing.
const UNRESOLVED_ROOT_COMMENTS = Object.freeze({
  _parentComment: null,
  resolved: false,
  isDeleted: false,
  decision: { $ne: COMMENT_DECISIONS.APPROVED },
});

// The open blocking comments, that keep an email from being approved: the
// unresolved root comments of priority "blocking". The aggregation of
// findApprovedMailingIds says the same as an expression (OPEN_BLOCKING_EXPR).
const OPEN_BLOCKING_ROOT_COMMENTS = Object.freeze({
  ...UNRESOLVED_ROOT_COMMENTS,
  severity: COMMENT_SEVERITIES.BLOCKING,
});
const OPEN_BLOCKING_EXPR = Object.freeze({
  $and: [
    { $eq: ['$resolved', false] },
    { $eq: ['$severity', COMMENT_SEVERITIES.BLOCKING] },
    { $ne: ['$decision', COMMENT_DECISIONS.APPROVED] },
  ],
});

// Static: Count unresolved root comments for a mailing
CommentSchema.statics.countUnresolvedByMailing = async function (mailingId) {
  return this.countDocuments({
    _mailing: mailingId,
    ...UNRESOLVED_ROOT_COMMENTS,
  });
};

// Static: the unresolved count of each mailing, by id (as a string), for the
// email listing; a mailing without one is absent.
CommentSchema.statics.countUnresolvedByMailings = async function (mailingIds) {
  const counts = await this.aggregate([
    { $match: { _mailing: { $in: mailingIds }, ...UNRESOLVED_ROOT_COMMENTS } },
    { $group: { _id: '$_mailing', count: { $sum: 1 } } },
  ]);
  return counts.reduce((byMailing, item) => {
    byMailing[item._id.toString()] = item.count;
    return byMailing;
  }, {});
};

// Static: ids (as strings) of the mailings whose latest root comment is an
// approval, with no blocking root comment open (ADR 0020). A comment posted
// after the approval, whatever it says, lifts it: a plain comment already is an
// implicit request for changes (plan section 3.4). A blocking comment reopened,
// or posted while the approval was being checked, lifts it too.
CommentSchema.statics.findApprovedMailingIds = async function (mailingIds) {
  const latestByMailing = await this.aggregate([
    {
      $match: {
        _mailing: { $in: mailingIds },
        _parentComment: null,
        isDeleted: false,
      },
    },
    { $sort: { createdAt: -1 } },
    {
      $group: {
        _id: '$_mailing',
        decision: { $first: '$decision' },
        openBlocking: { $sum: { $cond: [OPEN_BLOCKING_EXPR, 1, 0] } },
      },
    },
    { $match: { decision: COMMENT_DECISIONS.APPROVED, openBlocking: 0 } },
  ]);
  return latestByMailing.map((item) => item._id.toString());
};

// Static: Get comment counts grouped by block with severity info
CommentSchema.statics.getBlockCommentCounts = async function (mailingId) {
  return this.aggregate([
    {
      $match: {
        _mailing: new mongoose.Types.ObjectId(mailingId),
        ...UNRESOLVED_ROOT_COMMENTS,
      },
    },
    {
      $group: {
        _id: '$blockId',
        count: { $sum: 1 },
        hasBlocking: {
          $max: { $cond: [{ $eq: ['$severity', 'blocking'] }, 1, 0] },
        },
        hasImportant: {
          $max: { $cond: [{ $eq: ['$severity', 'important'] }, 1, 0] },
        },
      },
    },
  ]);
};

// Static: Delete comment and its replies (cascade)
CommentSchema.statics.deleteWithReplies = async function (commentId) {
  // Soft delete the comment and all its replies
  await this.updateMany(
    {
      $or: [{ _id: commentId }, { _parentComment: commentId }],
    },
    {
      isDeleted: true,
    }
  );
};

module.exports = {
  CommentSchema,
  COMMENT_CATEGORIES,
  COMMENT_SEVERITIES,
  COMMENT_DECISIONS,
  OPEN_BLOCKING_ROOT_COMMENTS,
  OPEN_BLOCKING_EXPR,
};
