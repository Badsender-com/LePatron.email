'use strict';

/**
 * What the usage report tests share (ADR 0036): two reports an assistant
 * sends, and the connections that send and read them.
 */

const harness = require('./mcp-harness');
const f = require('./mcp-fixtures');

const REPORT = 'report_usage';
const LIST = 'list_usage_reports';
const RESOLVE = 'resolve_usage_report';
const WRITE = ['mcp:read', 'skills:write'];
const MS_PER_MINUTE = 60 * 1000;
const MS_PER_DAY = 24 * 60 * MS_PER_MINUTE;

// A refusal that made the assistant change its approach, on a tool every
// connected user is offered.
const UNCLEAR_REFUSAL = {
  tool: 'list_mailings',
  kind: 'unclear_refusal',
  code: 'PERIOD_BACKWARDS',
  intent: 'List the mailings created last month',
  happened:
    'The refusal said the period ends before it starts; I swapped the two dates and called again.',
  suggestion: 'Say which argument is the start of the period',
};

// A tool that does not exist.
const NO_ARCHIVE = {
  tool: 'none',
  kind: 'missing_tool',
  intent: 'Archive an expertise the person no longer wants',
  happened: 'No tool archives; I told the person to do it in the back office.',
};

const call = async (client, name, args) => {
  try {
    return harness.answerOf(await client.callTool({ name, arguments: args }));
  } catch (error) {
    // A call refused before the tool runs (no MCP access) throws.
    return { error: error.message };
  }
};
const toolsOf = async (client) =>
  (await client.listTools()).tools.map((t) => t.name);

// A client user's connection, one per grant: the limits count per
// connection.
const asFrank = (grantId = 'grant-frank-1') =>
  harness.connectAs(f.FRANK, { clientId: 'claude', grantId });
// A super admin, as a development session connects to read the reports.
const asConsultant = (group = f.PLATFORM_GROUP) =>
  harness.connectAs(f.ALICE, { group, scopes: WRITE });

const report = async (args, grantId) =>
  call(await asFrank(grantId), REPORT, args);
const listed = async (filters = {}) =>
  call(await asConsultant(), LIST, filters);

module.exports = {
  REPORT,
  LIST,
  RESOLVE,
  WRITE,
  MS_PER_MINUTE,
  MS_PER_DAY,
  UNCLEAR_REFUSAL,
  NO_ARCHIVE,
  call,
  toolsOf,
  asFrank,
  asConsultant,
  report,
  listed,
};
