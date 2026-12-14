'use strict';

const { createMcpHandler } = require('@modelcontextprotocol/server');
const { createMcpServer } = require('./mcp-server.js');
const { onCatalogChanged } = require('../ai-skill/services/catalog-events.js');
const { boundListens, MAX_STREAMS } = require('./mcp-listen-streams.js');

/**
 * The MCP endpoint's handler (ADR 0012): a fresh server per request, built
 * for the token the request carries, in the 2026 protocol and the 2025 one.
 * The HTTP endpoint mounts it once the token is checked (mcp-http.js); the
 * acceptance tests drive it the same way (mcp-harness.js).
 *
 * When the catalog of skills and expertises changes, the clients that listen
 * are told that the lists of resources and prompts changed, and read them
 * again (ADR 0034). The streams they listen on are bounded
 * (mcp-listen-streams.js). Closing the handler stops it.
 *
 * @param {Object} [options] what `createMcpHandler` takes besides the
 *   server's factory, such as `onerror`
 * @returns {import('@modelcontextprotocol/server').McpHttpHandler}
 */
function createLePatronMcpHandler(options = {}) {
  const handler = createMcpHandler(
    ({ authInfo }) => createMcpServer({ authInfo }),
    { maxSubscriptions: MAX_STREAMS, ...options }
  );
  handler.fetch = boundListens(handler.fetch);
  const stop = onCatalogChanged(() => {
    handler.notify.resourcesChanged();
    handler.notify.promptsChanged();
  });
  const close = handler.close.bind(handler);
  handler.close = async () => {
    stop();
    await close();
  };
  return handler;
}

module.exports = { createLePatronMcpHandler };
