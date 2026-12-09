'use strict';

const { z } = require('zod');
const { McpUsageReports } = require('../common/models.common.js');
const { success, forPlatformManager } = require('./mcp-identity.js');
const { REFUSAL_CODES, failure } = require('./mcp-refusal-codes.js');
const { SETTING } = require('./mcp-tool-grammar.js');
const { AFTER_AGREEMENT_RULE: AFTER_AGREEMENT } = require('./mcp-guidance.js');
const { isObjectIdString } = require('../utils/model.js');

/**
 * `resolve_usage_report` (ADR 0036): whoever manages the platform closes
 * open usage reports, several at once, since a fix often answers many:
 * addressed, with an optional note such as a pull request, or dismissed,
 * with a reason. The report keeps who closed it and when.
 */

const MAX_REPORTS = 100;
const MAX_ID_LENGTH = 40;
const MAX_NOTE_LENGTH = 500;

const NOT_ALLOWED =
  'Not allowed: the usage reports are closed by those who may manage the platform.';
const REASON_REQUIRED =
  'A dismissal needs its reason, in note: why no change of the server will act on these reports.';

async function resolveUsageReports({ reportIds, outcome, note }, user) {
  const text = String(note || '').trim();
  if (outcome === 'dismissed' && !text) {
    return failure(REFUSAL_CODES.REASON_REQUIRED, REASON_REQUIRED);
  }
  const ids = [...new Set(reportIds.map(String))].filter(isObjectIdString);
  const open = await McpUsageReports.find(
    { _id: { $in: ids }, status: 'open' },
    { _id: 1 }
  ).lean();
  if (!open.length) {
    return failure(
      REFUSAL_CODES.NOT_FOUND,
      'No open usage report among these: they do not exist, or are closed. list_usage_reports gives their reportId.'
    );
  }
  const closed = await McpUsageReports.updateMany(
    { _id: { $in: open.map((r) => r._id) }, status: 'open' },
    {
      $set: {
        status: outcome,
        note: text || null,
        _resolvedBy: user._id,
        resolvedAt: new Date(),
      },
    }
  );
  // The reports this call closed: another may have closed some meanwhile.
  return success({ resolved: closed.modifiedCount ?? closed.nModified });
}

const RESOLVE_INPUT = z.object({
  reportIds: z
    .array(
      z
        .string()
        .max(MAX_ID_LENGTH)
        .describe('A report, as list_usage_reports gives its reportId.')
    )
    .min(1)
    .max(MAX_REPORTS)
    .describe(`The reports to close, ${MAX_REPORTS} at most.`),
  outcome: z
    .enum(['addressed', 'dismissed'])
    .describe(
      'addressed: a change of the server answers them. dismissed: none will.'
    ),
  note: z
    .string()
    .max(MAX_NOTE_LENGTH)
    .optional()
    .describe(
      'For addressed, what answers them, a pull request say; optional. For dismissed, the reason; required.'
    ),
});
const RESOLVE_OUTPUT = z.object({ resolved: z.number() });

function registerUsageReportResolving(server) {
  server.registerTool(
    'resolve_usage_report',
    {
      title: 'Close usage reports',
      description:
        'Closes open usage reports, several at once: addressed, with a note such as the pull request that answers them, or dismissed, with the reason. They leave the default listing of list_usage_reports and are read again with its status filter. ' +
        AFTER_AGREEMENT,
      inputSchema: RESOLVE_INPUT,
      outputSchema: RESOLVE_OUTPUT,
      annotations: SETTING,
    },
    forPlatformManager(NOT_ALLOWED)(resolveUsageReports)
  );
}

module.exports = { registerUsageReportResolving };
