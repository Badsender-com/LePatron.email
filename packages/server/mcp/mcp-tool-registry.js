'use strict';

/**
 * The tools each server registers, as the call guard (mcp-call-guard.js)
 * sees them registered, with the ids each declares: what the call log keeps
 * of a call, and the tools `report_usage` may be about. A name no server
 * registers is never kept as typed: the log and the usage signals read it
 * as `UNKNOWN_TOOL`.
 */

const UNKNOWN_TOOL = 'unknown_tool';

// The tools of each server, by name: the ids each declares.
const servers = new WeakMap();

/**
 * Starts the registry of a server, which the call guard fills as its tools
 * are registered.
 *
 * @param {Object} server the McpServer
 * @returns {Map<string, Object|null>} the ids each tool declares, by name
 */
function trackTools(server) {
  const tools = new Map();
  servers.set(server, tools);
  return tools;
}

/**
 * The names of the tools a server registers, so far.
 *
 * @param {Object} server the McpServer
 * @returns {string[]}
 */
function toolNamesOf(server) {
  return [...(servers.get(server)?.keys() || [])];
}

/**
 * A tool's name as the server may keep it: the name of a tool it registers,
 * or `UNKNOWN_TOOL`.
 *
 * @param {string} name
 * @param {{ has: Function }} known the names registered
 * @returns {string}
 */
function knownToolName(name, known) {
  return typeof name === 'string' && known.has(name) ? name : UNKNOWN_TOOL;
}

module.exports = { trackTools, toolNamesOf, knownToolName, UNKNOWN_TOOL };
