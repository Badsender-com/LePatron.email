'use strict';

const { Schema } = require('mongoose');

/**
 * How many usage reports a connection, a user or a company sent in a period
 * (ADR 0036), counted as each is stored: one atomic increment per report,
 * so that reports sent at once count as many. Removed once its period is
 * over.
 */
const McpUsageReportCountSchema = new Schema({
  // What is counted and over which period: `connection:<id>:<hour>`…
  key: { type: String, required: true },
  count: { type: Number, default: 0 },
  expiresAt: { type: Date, required: true },
});

McpUsageReportCountSchema.index({ key: 1 }, { unique: true });
McpUsageReportCountSchema.index({ expiresAt: 1 }, { expireAfterSeconds: 0 });

module.exports = McpUsageReportCountSchema;
