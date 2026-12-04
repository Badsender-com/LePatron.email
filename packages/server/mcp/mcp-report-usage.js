'use strict';

const { z } = require('zod');
const { McpUsageReports } = require('../common/models.common.js');
const { withIdentity, success } = require('./mcp-identity.js');
const {
  REFUSAL_CODES,
  KNOWN_CODES,
  failure,
} = require('./mcp-refusal-codes.js');
const { registeredToolNames } = require('./mcp-call-guard.js');
const { limitOf, PER_HOUR } = require('./mcp-usage-report-limits.js');
const { clock } = require('./mcp-rate-limit.js');
const { ADDITIVE } = require('./mcp-tool-grammar.js');
const { computeExpiresAt } = require('../group/log-retention.js');
const { USAGE_REPORT_KINDS } = require('./mcp-usage-report.schema.js');

/**
 * `report_usage` (ADR 0036): what a connected assistant reports of its own
 * use of LePatron. Its author is the assistant, which tells the person; no
 * form asks them, and no permission of the company beyond its MCP access is
 * needed: the report holds nothing of the conversation nor of the company.
 */

const NO_TOOL = 'none';
const MAX_TOOL_LENGTH = 40;
const MAX_INTENT = 300;
const MAX_HAPPENED = 500;
const MAX_SUGGESTION = 300;

const tooMany = (minutes) =>
  `This connection sent ${PER_HOUR} usage reports in the last hour: wait ${minutes} minute${
    minutes > 1 ? 's' : ''
  } before the next one, and keep only what matters.`;

const unknownTool = (tool) =>
  `tool: ${tool} is no tool of LePatron. Give the name of the tool concerned, or none when the tool you needed does not exist.`;

async function reportUsage(server, identity, args, ctx) {
  const tool = args.tool.trim();
  if (tool !== NO_TOOL && !registeredToolNames(server).includes(tool)) {
    return failure(REFUSAL_CODES.INVALID_ARGUMENTS, unknownTool(tool));
  }
  const authInfo = ctx.http?.authInfo || {};
  const caller = {
    userId: identity.user._id,
    clientId: authInfo.clientId || '',
    connectionId: authInfo.extra?.grantId || null,
  };
  const limit = await limitOf(caller, { tool, kind: args.kind });
  if (limit.duplicate)
    return success({ recorded: false, alreadyReported: true });
  if (limit.waitMinutes) {
    return failure(REFUSAL_CODES.RATE_LIMITED, tooMany(limit.waitMinutes));
  }
  const now = new Date(clock.now());
  const report = await McpUsageReports.create({
    _company: identity.group._id,
    _user: identity.user._id,
    clientId: caller.clientId,
    connectionId: caller.connectionId,
    tool,
    kind: args.kind,
    code: args.code || null,
    intent: args.intent,
    happened: args.happened,
    suggestion: args.suggestion || null,
    status: 'open',
    // On the limits' clock, which counts the reports by it.
    createdAt: now,
    expiresAt: computeExpiresAt(now, identity.group.logRetentionDays),
  });
  return success({ recorded: true, reportId: String(report._id) });
}

const REPORT_INPUT = z.object({
  tool: z
    .string()
    .min(1)
    .max(MAX_TOOL_LENGTH)
    .describe(
      'The name of the LePatron tool concerned, or none when the tool you needed does not exist, or for an overall report.'
    ),
  kind: z
    .enum(USAGE_REPORT_KINDS)
    .describe(
      'missing_tool: no tool does it. misleading_description: a description sent you the wrong way. unclear_refusal: a refusal did not tell you what to do. missing_information: an answer lacked what you needed. too_many_calls: it took far more calls than it should. overall: at the end of a task that took several tools, a detour or a missing step. other: anything else.'
    ),
  code: z
    .enum(KNOWN_CODES)
    .optional()
    .describe(
      `The code a refusal ended with ("Code: …"), if any: ${KNOWN_CODES.join(
        ', '
      )}.`
    ),
  intent: z
    .string()
    .min(1)
    .max(MAX_INTENT)
    .describe('What you meant to do, in a sentence.'),
  happened: z
    .string()
    .min(1)
    .max(MAX_HAPPENED)
    .describe('What happened, and what you did instead.'),
  suggestion: z
    .string()
    .max(MAX_SUGGESTION)
    .optional()
    .describe('What would have helped.'),
});

const REPORT_OUTPUT = z.object({
  recorded: z.boolean(),
  reportId: z.string().optional(),
  // The same tool and kind, already reported that day on this connection.
  alreadyReported: z.boolean().optional(),
});

function registerReportUsage(server) {
  server.registerTool(
    'report_usage',
    {
      title: 'Report what was hard about LePatron',
      description:
        "Reports your own use of LePatron's tools to the people who build them: a tool you lacked, a description that misled you, a refusal that did not tell you what to do, a task that took too many calls. Write it in English, about LePatron's tools only: nothing of the conversation, no content of a mailing, a skill or an expertise, no name of a person or a company. It reaches the platform company. Tell the person in one line of your answer that you reported it. Five reports an hour per connection; a tool and a kind already reported that day are not stored again. What the user thinks of LePatron is a feedback: submit_feedback; what the work taught about a skill or an expertise is a retex: report_retex.",
      inputSchema: REPORT_INPUT,
      outputSchema: REPORT_OUTPUT,
      annotations: ADDITIVE,
    },
    withIdentity((identity, args, ctx) =>
      reportUsage(server, identity, args, ctx)
    )
  );
}

module.exports = { registerReportUsage };
