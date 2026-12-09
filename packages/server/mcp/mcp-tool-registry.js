'use strict';

/**
 * The tools each server registers, as the call guard (mcp-call-guard.js)
 * sees them registered, with the ids each declares: what the call log keeps
 * of a call, and the tools `report_usage` may be about. A name no server
 * registers is never kept as typed: the log and the usage signals read it
 * as `UNKNOWN_TOOL`.
 */

const UNKNOWN_TOOL = 'unknown_tool';

// The tools of each server, by name: the ids each declares, and what each
// announces in `tools/list`.
const servers = new WeakMap();
const announced = new WeakMap();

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
  announced.set(server, new Map());
  return tools;
}

/**
 * Keeps what a tool announces, its configuration as registered: what the
 * server's version is a fingerprint of (mcp-server-version.js).
 *
 * @param {Object} server the McpServer
 * @param {string} name
 * @param {Object} config
 */
function announceTool(server, name, config) {
  announced.get(server)?.set(name, config || {});
}

/**
 * What the tools of a server announce, so far.
 *
 * @param {Object} server the McpServer
 * @returns {Map<string, Object>} each tool's configuration, by name
 */
function toolConfigsOf(server) {
  return announced.get(server) || new Map();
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

module.exports = {
  trackTools,
  announceTool,
  toolNamesOf,
  toolConfigsOf,
  knownToolName,
  UNKNOWN_TOOL,
};
