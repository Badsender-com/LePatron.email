'use strict';

const { Schema } = require('mongoose');
const { ObjectId } = Schema.Types;
const { UserModel, GroupModel } = require('../constant/model.names.js');
const { READABLE_CODES } = require('./mcp-refusal-codes.js');

// What a usage report can be about (ADR 0036).
const USAGE_REPORT_KINDS = Object.freeze([
  'missing_tool',
  'misleading_description',
  'unclear_refusal',
  'missing_information',
  'too_many_calls',
  'overall',
  'other',
]);

const USAGE_REPORT_STATUSES = Object.freeze(['open', 'addressed', 'dismissed']);

/**
 * A usage report (ADR 0036): what a connected assistant reports of its own
 * use of LePatron, a tool it lacked, a description that misled it, a refusal
 * that did not tell it what to do. Nothing of the conversation nor of the
 * company's data: the tool concerned, the refusal code, and a few words of
 * the assistant. Read by the platform company only, removed at the end of
 * the company's log retention.
 */
const McpUsageReportSchema = new Schema(
  {
    _company: { type: ObjectId, ref: GroupModel, required: true },
    _user: { type: ObjectId, ref: UserModel, required: true },
    clientId: { type: String, default: '' },
    // The connection it came from, which its limits count by.
    connectionId: { type: String, default: null },
    // A tool of LePatron, or `none` for a tool that does not exist.
    tool: { type: String, required: true },
    kind: { type: String, enum: USAGE_REPORT_KINDS, required: true },
    // The day it was sent, in UTC (YYYY-MM-DD): a tool and a kind once a
    // day per connection.
    day: { type: String, required: true },
    code: { type: String, enum: [...READABLE_CODES, null], default: null },
    intent: { type: String, required: true },
    happened: { type: String, required: true },
    suggestion: { type: String, default: null },
    status: { type: String, enum: USAGE_REPORT_STATUSES, default: 'open' },
    // Addressed: what addressed it, a pull request say. Dismissed: why.
    note: { type: String, default: null },
    _resolvedBy: { type: ObjectId, ref: UserModel, default: null },
    resolvedAt: { type: Date, default: null },
    expiresAt: { type: Date, default: null },
  },
  { timestamps: true }
);

McpUsageReportSchema.index({ createdAt: -1 });
// A tool and a kind once a day per connection, whatever arrives at once.
McpUsageReportSchema.index(
  { connectionId: 1, tool: 1, kind: 1, day: 1 },
  {
    unique: true,
    partialFilterExpression: { connectionId: { $type: 'string' } },
  }
);
// The reports of a connection, or of a user from an application.
McpUsageReportSchema.index({ connectionId: 1, createdAt: -1 });
McpUsageReportSchema.index({ _user: 1, clientId: 1, createdAt: -1 });
// A company's reports: their retention re-stamped.
McpUsageReportSchema.index({ _company: 1, createdAt: -1 });
// The group's log retention, as for the call log: no scheduler.
McpUsageReportSchema.index({ expiresAt: 1 }, { expireAfterSeconds: 0 });

module.exports = McpUsageReportSchema;
module.exports.USAGE_REPORT_KINDS = USAGE_REPORT_KINDS;
module.exports.USAGE_REPORT_STATUSES = USAGE_REPORT_STATUSES;
