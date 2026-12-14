'use strict';

/**
 * Harness of the MCP acceptance tests (epic #1290, ADR 0012): the MCP server
 * driven by an in-memory MCP client, the way a connected application sees it.
 *
 * - `seed(records)` empties the stand-ins for the models and stores the
 *   records, as the schemas declare them (see `mcp-fixtures.js`).
 * - `connectAs(userId, options)` connects an MCP client to a fresh MCP server,
 *   with the identity a validated access token carries: the user, the group
 *   the token is bound to (the user's own group unless `group` says
 *   otherwise, as for a super admin), the consented `scopes` and the
 *   `clientId` of the connected application, and the `grantId` of its
 *   connection. Resolves with the SDK client.
 * - `connectModernAs(userId, options)` connects the same way, through the MCP
 *   endpoint's handler in the 2026 protocol, as a client of today does over
 *   HTTP: a server per request, the cache hints of what it answers, and the
 *   changes it publishes (`client.listen`). Resolves with the SDK client.
 * - Both take `elicitation`, a function answering each form the server asks
 *   the person to fill in (ADR 0035), as a person would in their client:
 *   the client then declares the form elicitation, and keeps every form it
 *   was shown in `client.forms`; `elicitationModes` declares other modes
 *   than the form (`{ url: {} }`). With `manual: true`, the 2026 client
 *   answers no form by itself: a call that needs one resolves with what the
 *   server asked (`resultType: 'input_required'`), for the test to call
 *   again with the answer and the state of its choosing.
 * - `update(collection, id, changes)` changes a stored record between two
 *   calls, the way the app would (a role changed, an account deactivated, MCP
 *   access turned off).
 * - `stored(collection)` answers what a collection holds, for what no MCP
 *   client can read.
 * - `callLogs()` resolves with the call log, once the logs of the calls made
 *   so far are written: the server writes them in the background.
 * - `advanceClock(ms)` moves the server's clock forward, for what is counted
 *   per minute (the rate limit).
 * - `disconnect()` closes every client opened since the last `seed`, once
 *   the call logs being written are.
 *
 * Requiring this file replaces the models with the stand-ins of
 * `mcp-fake-models.js` for the whole test file, and quiets the logger: require
 * it before anything that reads the models.
 */

const { createMcpStore } = require('./mcp-fake-models');

const store = createMcpStore();

jest.doMock(
  '../../packages/server/common/models.common.js',
  () => store.models
);
jest.doMock('../../packages/server/utils/logger.js', () => ({
  log: jest.fn(),
  info: jest.fn(),
  warn: jest.fn(),
  error: jest.fn(),
  debug: jest.fn(),
}));

const {
  Client,
  InMemoryTransport,
  StreamableHTTPClientTransport,
} = require('@modelcontextprotocol/client');

let clients = [];
let handlers = [];

// Required where used, as everything of the server the tests reach.
const rateLimit = () => require('../../packages/server/mcp/mcp-rate-limit.js');
const retexForms = () =>
  require('../../packages/server/mcp/mcp-retex-forms.js');
const callLog = () => require('../../packages/server/mcp/mcp-call-log.js');
const catalogEvents = () =>
  require('../../packages/server/ai-skill/services/catalog-events.js');

// Every test starts at the real time, with no call counted, and no change of
// the catalog waiting to be told.
function seed(records) {
  store.seed(records);
  const limit = rateLimit();
  limit.forgetCounts();
  limit.clock.now = Date.now;
  retexForms().forgetRetexForms();
  callLog().forgetRetentions();
  catalogEvents().forgetWaitingChange();
}

function stored(collection) {
  return store.stored(collection);
}

async function callLogs() {
  await callLog().callLogsWritten();
  return store.stored('callLogs');
}

function update(collection, id, changes) {
  store.update(collection, id, changes);
}

// The group a token is bound to: the one picked at consent, or else the
// user's own, as the consent screen offers a non super admin nothing else.
async function boundGroupOf(userId, options) {
  if ('group' in options) return options.group;
  const user = await store.models.Users.findById(userId).lean();
  return user ? String(user._company) : null;
}

// The validated access token a request carries, as the MCP endpoint hands it
// to the server once checked.
async function authInfoOf(userId, options) {
  const { scopes = ['mcp:read'], clientId = 'test-client' } = options;
  return {
    token: `token-of-${userId}`,
    clientId,
    scopes,
    extra: {
      userId,
      groupId: await boundGroupOf(userId, options),
      // The grant whose connection the token carries (the drafts mode).
      ...(options.grantId && { grantId: options.grantId }),
    },
  };
}

// A client of the acceptance tests, with the form elicitation when the test
// answers the forms, and `protocol` the options of its version negotiation.
function clientOf(options, protocol = {}) {
  const client = new Client(
    { name: 'mcp-acceptance-tests', version: '1.0.0' },
    {
      ...protocol,
      ...((options.elicitation || options.elicitationModes) && {
        capabilities: {
          elicitation: options.elicitationModes || { form: {} },
        },
      }),
      ...(options.manual && { inputRequired: { autoFulfill: false } }),
    }
  );
  client.forms = [];
  if (options.elicitation) {
    client.setRequestHandler('elicitation/create', async (request) => {
      client.forms.push(request.params);
      return options.elicitation(request.params);
    });
  }
  return client;
}

async function connectAs(userId, options = {}) {
  const authInfo = await authInfoOf(userId, options);

  // Required here: the server reads the models, which must be the stand-ins.
  const {
    createMcpServer,
  } = require('../../packages/server/mcp/mcp-server.js');
  const {
    resolveIdentity,
  } = require('../../packages/server/mcp/mcp-identity.js');
  // Built per connection, as the HTTP endpoint builds one per request once
  // the token is checked: what it offers depends on the token's scopes and
  // on who holds it. The identity is resolved as the endpoint resolves it,
  // for the server only: each call resolves its own again, so a change
  // between two calls reaches the second one. A token refused here builds a
  // server too, whose calls are refused.
  const identity = await resolveIdentity(authInfo).catch(() => undefined);
  const server = createMcpServer({ authInfo: { ...authInfo, identity } });
  const [clientSide, serverSide] = InMemoryTransport.createLinkedPair();
  // What the HTTP transport does once the bearer token is validated: every
  // message reaches the server with the token's identity.
  const send = clientSide.send.bind(clientSide);
  clientSide.send = (message, sendOptions) =>
    send(message, { ...sendOptions, authInfo });

  await server.connect(serverSide);
  const client = clientOf(options);
  await client.connect(clientSide);
  clients.push(client);
  return client;
}

/**
 * A client of the MCP endpoint in the 2026 protocol, its requests handed to
 * the endpoint's handler with the token, as the HTTP endpoint does once the
 * token is checked: every request builds its own server, for the identity
 * resolved then (mcp-http.js).
 */
async function connectModernAs(userId, options = {}) {
  const authInfo = await authInfoOf(userId, options);
  const {
    createLePatronMcpHandler,
  } = require('../../packages/server/mcp/mcp-handler.js');
  const {
    resolveIdentity,
  } = require('../../packages/server/mcp/mcp-identity.js');
  const handler = createLePatronMcpHandler();
  handlers.push(handler);
  const fetch = async (url, init) => {
    const identity = await resolveIdentity(authInfo).catch(() => undefined);
    return handler.fetch(new Request(url, init), {
      authInfo: { ...authInfo, identity },
    });
  };
  const client = clientOf(options, {
    versionNegotiation: { mode: { pin: '2026-07-28' } },
  });
  await client.connect(
    new StreamableHTTPClientTransport(new URL('http://lepatron.test/mcp'), {
      fetch,
    })
  );
  clients.push(client);
  return client;
}

function advanceClock(ms) {
  const { clock } = rateLimit();
  const previous = clock.now;
  clock.now = () => previous() + ms;
}

// Each test leaves no call log still being written for the next one to find.
async function disconnect() {
  const open = clients;
  const served = handlers;
  clients = [];
  handlers = [];
  await Promise.all(open.map((client) => client.close()));
  await Promise.all(served.map((handler) => handler.close()));
  await callLog().callLogsWritten();
}

// What a tool answers, as the client receives it: the structured content, or
// the error a tool reports in its result.
function answerOf(result) {
  if (result.isError) {
    const text = result.content.map((part) => part.text).join('\n');
    return { error: text };
  }
  return result.structuredContent;
}

// What a person answers to a form (ADR 0035): yes, no, or the form closed.
const YES = () => ({ action: 'accept', content: { confirm: 'yes' } });
const NO = () => ({ action: 'accept', content: { confirm: 'no' } });
const DECLINE = () => ({ action: 'decline' });
const CANCEL = () => ({ action: 'cancel' });

module.exports = {
  YES,
  NO,
  DECLINE,
  CANCEL,
  seed,
  connectAs,
  connectModernAs,
  update,
  stored,
  callLogs,
  advanceClock,
  disconnect,
  answerOf,
};
