'use strict';

const { Schema } = require('mongoose');
const { ObjectId } = Schema.Types;
const { UserModel, GroupModel } = require('../constant/model.names.js');

// A version of a skill or an expertise: what a retex is about, or the
// version that addressed it, which may be of another one.
const AboutSchema = new Schema(
  {
    kind: { type: String, enum: ['skill', 'expertise'], required: true },
    id: { type: String, required: true },
    version: { type: String, required: true },
  },
  { _id: false }
);

/**
 * A retex (ADR 0021): what a user's work taught about a skill or an expertise,
 * a divergence or a complement, never a summary of the session. The author is
 * kept for the company's sake, and never shown: a reader sees the company and
 * whether the author was a consultant of the platform company or a client
 * user. Open, it has no expiry; addressed or dismissed, it follows the
 * company's log retention.
 *
 * A client user's retex belongs to their company. A consultant's belongs to
 * the platform company, whatever company they connected to: it is their
 * know-how, not their client's words, and it outlives the client.
 */
const McpRetexSchema = new Schema(
  {
    _company: { type: ObjectId, ref: GroupModel, required: true },
    // The company of the connection it was reported from, as context only:
    // a consultant's client. Emptied when that company is deleted.
    _connectedCompany: { type: ObjectId, ref: GroupModel, default: null },
    _user: { type: ObjectId, ref: UserModel, required: true },
    author: { type: String, enum: ['consultant', 'client'], required: true },
    clientId: { type: String, default: '' },
    // When a client user's approval was given: a super admin's retex asks
    // for none.
    approvedAt: { type: Date, default: null },
    // How it was given (ADR 0035): in a form the person answered, or as the
    // assistant said so.
    approvedVia: {
      type: String,
      enum: ['form', 'assistant', null],
      default: null,
    },
    // The digest of the form's answer that approved it: an answer approves
    // one retex.
    approvalDigest: { type: String, default: null },
    kind: { type: String, enum: ['divergence', 'complement'], required: true },
    // What it is about; null for a complement about no skill or expertise,
    // which names a kind of know-how and a part of the email instead.
    about: { type: AboutSchema, default: null },
    category: { type: String, default: null },
    part: { type: String, default: null },
    // The passage: an expertise's section anchor, or a quotation of a skill.
    section: { type: String, default: null },
    quote: { type: String, default: null },
    // The quotation whatever its spacing and case, which the candidates of a
    // convergence are matched on (mcp-retex-candidates.js).
    flatQuote: { type: String, default: null },
    // A divergence.
    recommended: { type: String, default: null },
    decided: { type: String, default: null },
    why: { type: String, default: null },
    // A complement.
    missing: { type: String, default: null },
    brought: { type: String, default: null },
    source: { type: String, default: null },
    status: {
      type: String,
      enum: ['open', 'addressed', 'dismissed'],
      default: 'open',
    },
    addressedIn: { type: AboutSchema, default: null },
    dismissal: {
      type: new Schema(
        { reason: { type: String, required: true }, _user: ObjectId },
        { _id: false }
      ),
      default: null,
    },
    closedAt: { type: Date, default: null },
    expiresAt: { type: Date, default: null },
  },
  { timestamps: true }
);

McpRetexSchema.index({ status: 1, createdAt: -1 });
// What list_retex, the candidates of a convergence and the counts of the
// searches filter on, the latest first.
McpRetexSchema.index({
  status: 1,
  'about.kind': 1,
  'about.id': 1,
  createdAt: -1,
});
McpRetexSchema.index({ status: 1, category: 1, part: 1, createdAt: -1 });
// A change of the company's retention re-stamps its closed retex
// (group/log-retention.js).
McpRetexSchema.index({ _company: 1, closedAt: -1 });
// A company's retex of the last day, against its daily cap.
McpRetexSchema.index({ _company: 1, createdAt: -1 });
McpRetexSchema.index({ expiresAt: 1 }, { expireAfterSeconds: 0 });
McpRetexSchema.index(
  { approvalDigest: 1 },
  {
    unique: true,
    partialFilterExpression: { approvalDigest: { $type: 'string' } },
  }
);

module.exports = McpRetexSchema;
