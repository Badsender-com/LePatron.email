'use strict';

const { z } = require('zod');
const { withIdentity, success } = require('./mcp-identity.js');
const {
  REFUSAL_CODES,
  READABLE_CODES,
  failure,
} = require('./mcp-refusal-codes.js');
const { toolNamesOf } = require('./mcp-tool-registry.js');
const {
  storedWithin,
  dayOf,
  PER_HOUR,
  PER_USER_PER_DAY,
  PER_COMPANY_PER_DAY,
} = require('./mcp-usage-report-limits.js');
const { writtenFields } = require('./mcp-usage-report-text.js');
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

const BOUNDS = {
  connection: `This connection sent ${PER_HOUR} usage reports this hour`,
  user: `This account sent ${PER_USER_PER_DAY} usage reports today`,
  company: `This company sent ${PER_COMPANY_PER_DAY} usage reports today`,
};
const tooMany = ({ scope, waitMinutes }) =>
  `${BOUNDS[scope]}: wait ${waitMinutes} minute${
    waitMinutes > 1 ? 's' : ''
  } before the next one, and keep only what matters.`;

const unknownTool = (tool) =>
  `tool: ${tool} is no tool of LePatron. Give the name of the tool concerned, or none when the tool you needed does not exist.`;

async function reportUsage(server, identity, args, ctx) {
  const tool = args.tool.trim();
  if (tool !== NO_TOOL && !toolNamesOf(server).includes(tool)) {
    return failure(REFUSAL_CODES.INVALID_ARGUMENTS, unknownTool(tool));
  }
  const words = writtenFields(args);
  if (words.refused) {
    return failure(REFUSAL_CODES.INVALID_ARGUMENTS, words.refused);
  }
  const authInfo = ctx.http?.authInfo || {};
  const caller = {
    userId: identity.user._id,
    companyId: identity.group._id,
    clientId: authInfo.clientId || '',
    connectionId: authInfo.extra?.grantId || null,
  };
  // On the limits' clock, which counts the reports by it.
  const now = new Date(clock.now());
  const stored = await storedWithin(caller, {
    _company: caller.companyId,
    _user: caller.userId,
    clientId: caller.clientId,
    connectionId: caller.connectionId,
    tool,
    kind: args.kind,
    day: dayOf(now),
    code: args.code || null,
    ...words,
    status: 'open',
    createdAt: now,
    expiresAt: computeExpiresAt(now, identity.group.logRetentionDays),
  });
  if (stored.duplicate) {
    return success({ recorded: false, alreadyReported: true });
  }
  if (stored.over) {
    return failure(REFUSAL_CODES.RATE_LIMITED, tooMany(stored.over));
  }
  return success({ recorded: true, reportId: String(stored.report._id) });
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
    .enum(READABLE_CODES)
    .optional()
    .describe(
      `The code a refusal ended with ("Code: …"), if any: ${READABLE_CODES.join(
        ', '
      )}.`
    ),
  intent: z
    .string()
    .min(1)
    .max(MAX_INTENT)
    .describe(
      'What you meant to do, in a sentence: no email address, link or identifier.'
    ),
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
        "Reports your own use of LePatron's tools to the people who build them: a tool you lacked, a description that misled you, a refusal that did not tell you what to do, a task that took too many calls. Write it in English, about LePatron's tools only: nothing of the conversation, no content of a mailing, a skill or an expertise, no name of a person or a company. It reaches the platform company. Tell the person in one line of your answer that you reported it. Five reports an hour per connection, twenty a day per account, fifty a day per company; a tool and a kind already reported that day are not stored again. No email address, link or identifier of a record in the text: such a report is refused. What the user thinks of LePatron is a feedback: submit_feedback; what the work taught about a skill or an expertise is a retex: report_retex.",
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
