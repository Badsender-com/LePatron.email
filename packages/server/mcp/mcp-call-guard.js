'use strict';

const {
  ProtocolError,
  ProtocolErrorCode,
} = require('@modelcontextprotocol/server');
const { REFUSAL_CODES, codeOfResult } = require('./mcp-refusal-codes.js');
const { isObjectIdString } = require('../utils/model.js');
const { admitCaller, admitCompany, refusalOf } = require('./mcp-rate-limit.js');
const { identify } = require('./mcp-identity.js');
const { recordCall, callStarted } = require('./mcp-call-log.js');
const {
  declaredIdsOf,
  whatWasAsked,
  cut,
  MAX_NAME_LENGTH,
} = require('./mcp-call-ids.js');

// What is counted and logged: what a connected application asks of LePatron,
// not the handshake. The skills a client installs too (ADR 0034). The
// streams of changes are served past these handlers, and counted where they
// open (mcp-listen-streams.js).
const GUARDED_METHODS = /^(tools|resources|prompts|completion|skills)\//;

// How a call ended: a tool reports its failure in its result, any other
// handler throws it. A call whose caller was refused ended in that refusal.
function outcomeOf(failed, refusal) {
  if (!failed) return 'ok';
  return refusal instanceof ProtocolError ? 'refused' : 'error';
}

// The code the log keeps of how a call ended (ADR 0036): the one its result
// carries, the caller's refusal, or, for a handler that threw, its arguments
// refused or no code of its own.
function codeOf(outcome, result, thrown) {
  if (outcome === 'ok') return null;
  if (outcome === 'refused') return REFUSAL_CODES.ACCESS_REFUSED;
  if (result) return codeOfResult(result);
  return thrown instanceof ProtocolError &&
    thrown.code === ProtocolErrorCode.InvalidParams
    ? REFUSAL_CODES.INVALID_ARGUMENTS
    : REFUSAL_CODES.UNCODED;
}

/**
 * A request handler, counted against the rate limit and logged (ADR 0012).
 * Who calls is resolved once, here, for the handler too (`identify`): the
 * call counts against the company once its caller is known to be one of its
 * members still. The log keeps metadata only: who, from which application,
 * what was asked by its ids, how long it took and how it ended.
 */
function guardedCall(method, handler, declared) {
  return async (request, ctx) => {
    const authInfo = ctx?.http?.authInfo || {};
    // Ids as the server wrote them in the token, checked as such before any
    // query, as withIdentity does: anything else counts and logs as none.
    const { extra = {} } = authInfo;
    const userId = isObjectIdString(extra.userId) ? extra.userId : null;
    const groupId = isObjectIdString(extra.groupId) ? extra.groupId : null;
    const clientId = cut(authInfo.clientId, MAX_NAME_LENGTH) || '';

    // Counted before anything of the request is read.
    const overCaller = admitCaller({ userId, groupId, clientId });
    const entry = {
      _user: userId,
      _company: groupId,
      clientId,
      method,
      ...whatWasAsked(method, request.params, declared),
    };
    const { identity, refusal } = overCaller ? {} : await identify(ctx);
    const over = overCaller || (refusal ? null : admitCompany(groupId));
    if (over) {
      if (over.firstRefusal) {
        recordCall({
          ...entry,
          durationMs: 0,
          outcome: 'rate_limited',
          code: REFUSAL_CODES.RATE_LIMITED,
        });
      }
      throw refusalOf(over);
    }

    // The static listings answer anyone; a handler that reads data throws
    // the refusal `identify` kept for it (withIdentity).
    const startedAt = Date.now();
    let failed = true;
    let result;
    let thrown;
    try {
      result = await handler(request, ctx);
      failed = Boolean(result?.isError);
      return result;
    } catch (err) {
      thrown = err;
      throw err;
    } finally {
      // Written in the background: the answer does not wait for its log.
      const outcome = outcomeOf(failed, refusal);
      recordCall(
        {
          ...entry,
          durationMs: Date.now() - startedAt,
          outcome,
          code: codeOf(outcome, result, thrown),
        },
        identity
      );
    }
  };
}

// A guarded call counts as running from its start to its log, for what stops
// the server to wait for (callsAndLogsDone).
function guarded(method, handler, declared) {
  const call = guardedCall(method, handler, declared);
  return async (request, ctx) => {
    const over = callStarted();
    try {
      return await call(request, ctx);
    } finally {
      over();
    }
  };
}

// The tools of each server guarded, as registered.
const registered = new WeakMap();

/**
 * The names of the tools a server guarded registers, so far.
 *
 * @param {import('@modelcontextprotocol/server').McpServer} server
 * @returns {string[]}
 */
function registeredToolNames(server) {
  return [...(registered.get(server)?.keys() || [])];
}

/**
 * Guards every handler the server registers from now on. The SDK pinned in
 * package.json wraps each registered handler with `_wrapHandler`, its hook for
 * this; the handshake is registered before and stays out. The tools
 * registered from now on say which of their arguments are ids.
 *
 * @param {import('@modelcontextprotocol/server').McpServer} server
 */
function guardCalls(server) {
  // The ids each tool declares, as it is registered: the log keeps those.
  const declared = new Map();
  registered.set(server, declared);
  const register = server.registerTool.bind(server);
  // eslint-disable-next-line no-param-reassign
  server.registerTool = (name, config, callback) => {
    declared.set(name, declaredIdsOf(config && config.inputSchema));
    return register(name, config, callback);
  };

  const inner = server.server;
  const wrap = inner._wrapHandler.bind(inner);
  inner._wrapHandler = (method, handler) =>
    wrap(
      method,
      GUARDED_METHODS.test(method)
        ? guarded(method, handler, declared)
        : handler
    );
}

module.exports = { guardCalls, registeredToolNames };
