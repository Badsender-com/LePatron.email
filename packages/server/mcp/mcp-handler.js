'use strict';

const { createMcpHandler } = require('@modelcontextprotocol/server');
const { createMcpServer } = require('./mcp-server.js');

/**
 * The MCP endpoint's handler (ADR 0012): a fresh server per request, built
 * for the token the request carries, in the 2026 protocol and the 2025 one.
 * The HTTP endpoint mounts it once the token is checked (mcp-http.js); the
 * acceptance tests drive it the same way (mcp-harness.js).
 *
 * @param {Object} [options] what `createMcpHandler` takes besides the
 *   server's factory, such as `onerror`
 * @returns {import('@modelcontextprotocol/server').McpHttpHandler}
 */
function createLePatronMcpHandler(options = {}) {
  return createMcpHandler(
    ({ authInfo }) => createMcpServer({ authInfo }),
    options
  );
}

module.exports = { createLePatronMcpHandler };
