'use strict';

const { ProtocolErrorCode } = require('@modelcontextprotocol/server');
const { isObjectIdString } = require('../utils/model.js');
const { admitCaller, admitCompany, refusalOf } = require('./mcp-rate-limit.js');
const { cut, MAX_NAME_LENGTH } = require('./mcp-call-ids.js');

// The request that opens a stream of changes (ADR 0034). The SDK's handler
// serves it itself, past the handlers the call guard wraps: it is counted
// and bounded here.
const LISTEN = 'subscriptions/listen';
const HOUR = 3600 * 1000;
// As long as a client keeps what it read: closed then, the stream is opened
// again by its client, with a token checked again.
const STREAM_LIFETIME_MS = HOUR;
// A user's assistants each listen once per session: a few at a time.
const MAX_STREAMS_PER_USER = 10;
// Each stream holds a connection open: bounded per process.
const MAX_STREAMS = 500;

// The JSON-RPC message a request carries: parsed already by the app, or read
// from a copy of the request, which the handler reads in turn.
async function messageOf(request, parsedBody) {
  if (parsedBody !== undefined) return parsedBody;
  if (request.method !== 'POST') return undefined;
  try {
    return await request.clone().json();
  } catch {
    return undefined;
  }
}

const isListen = (message) =>
  Boolean(message) && !Array.isArray(message) && message.method === LISTEN;

// Refused in the request's own answer, as the SDK refuses a listen.
function refusal(id, { code, message, data }) {
  return Response.json(
    {
      jsonrpc: '2.0',
      id: id === undefined ? null : id,
      error: { code, message, ...(data && { data }) },
    },
    { status: 200 }
  );
}

// Who listens, from what the token says, as the call guard reads it.
function callerOf(authInfo = {}) {
  const { extra = {} } = authInfo;
  return {
    userId: isObjectIdString(extra.userId) ? extra.userId : null,
    groupId: isObjectIdString(extra.groupId) ? extra.groupId : null,
    clientId: cut(authInfo.clientId, MAX_NAME_LENGTH) || '',
  };
}

// The response, whose body says when it ends: read to its end, cancelled by
// its reader, or failed.
function endingWith(response, onEnd) {
  if (!response.body) {
    onEnd();
    return response;
  }
  const reader = response.body.getReader();
  const body = new ReadableStream({
    async pull(controller) {
      try {
        const { done, value } = await reader.read();
        if (!done) return controller.enqueue(value);
        onEnd();
        return controller.close();
      } catch (error) {
        onEnd();
        return controller.error(error);
      }
    },
    cancel(reason) {
      onEnd();
      return reader.cancel(reason);
    },
  });
  return new Response(body, {
    status: response.status,
    statusText: response.statusText,
    headers: response.headers,
  });
}

/**
 * Bounds the streams of changes a handler serves (ADR 0034): opening one
 * counts against the rate limit as a call does (mcp-call-guard.js); a user
 * holds a few at most, counted until each closes; and each closes after the
 * hour a client keeps what it read, for its client to open it again with a
 * token checked again.
 *
 * @param {Function} fetch the handler's `fetch`
 * @param {{ maxPerUser?: number, lifetimeMs?: number }} [options]
 * @returns {Function} the handler's `fetch`, bounded
 */
function boundListens(
  fetch,
  { maxPerUser = MAX_STREAMS_PER_USER, lifetimeMs = STREAM_LIFETIME_MS } = {}
) {
  const openPerUser = new Map();
  const release = (key) => {
    const left = (openPerUser.get(key) || 1) - 1;
    if (left > 0) openPerUser.set(key, left);
    else openPerUser.delete(key);
  };

  return async (request, options = {}) => {
    const message = await messageOf(request, options.parsedBody);
    if (!isListen(message)) return fetch(request, options);

    const caller = callerOf(options.authInfo);
    // The company counts once its caller is known to be one of its members.
    const over =
      admitCaller(caller) ||
      (options.authInfo?.identity ? admitCompany(caller.groupId) : null);
    if (over) return refusal(message.id, refusalOf(over));

    const key = caller.userId || '';
    if ((openPerUser.get(key) || 0) >= maxPerUser) {
      return refusal(message.id, {
        code: ProtocolErrorCode.InvalidRequest,
        message: `Too many streams of changes open: LePatron keeps ${maxPerUser} open at most for this account. Close one before opening another.`,
      });
    }
    openPerUser.set(key, (openPerUser.get(key) || 0) + 1);

    const lifetime = new AbortController();
    const timer = setTimeout(() => lifetime.abort(), lifetimeMs);
    let ended = false;
    const end = () => {
      if (ended) return;
      ended = true;
      clearTimeout(timer);
      release(key);
    };
    try {
      const response = await fetch(
        new Request(request, {
          signal: AbortSignal.any([request.signal, lifetime.signal]),
        }),
        options
      );
      return endingWith(response, end);
    } catch (error) {
      end();
      throw error;
    }
  };
}

module.exports = {
  boundListens,
  MAX_STREAMS,
  MAX_STREAMS_PER_USER,
  STREAM_LIFETIME_MS,
};
