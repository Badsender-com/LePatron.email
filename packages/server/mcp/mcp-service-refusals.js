'use strict';

const {
  ProtocolError,
  ProtocolErrorCode,
} = require('@modelcontextprotocol/server');
const ERROR_CODES = require('../constant/error-codes.js');
const {
  REFUSAL_CODES,
  failure,
  labelledText,
  codeOfStatus,
} = require('./mcp-refusal-codes.js');

// What a service's refusal becomes for the assistant (ADR 0012, ADR 0036):
// its message, what it carries besides, and its code as a label.

/**
 * Whether a service refused a request with a message meant to be shown: an
 * `http-errors` 4xx with `expose`. Anything else is not for the assistant.
 *
 * @param {Error} error
 * @returns {boolean}
 */
function isRefusal(error) {
  const status = error && error.status;
  return (
    Boolean(error) && error.expose === true && status >= 400 && status < 500
  );
}

// What an `http-errors` refusal carries besides its message, its status and
// its code: the expertises at fault, a bound… (`createError(400, CODE, {
// max })`). Its code is told as a label, never in what it carries.
const NOT_DETAILS = new Set([
  'message',
  'name',
  'stack',
  'status',
  'statusCode',
  'expose',
  'headers',
  'refusalCode',
]);
function detailsOf(error) {
  const details = Object.fromEntries(
    Object.entries(error).filter(([key]) => !NOT_DETAILS.has(key))
  );
  return Object.keys(details).length ? details : undefined;
}

// The MCP error of a request the services refuse (`http-errors`), by status:
// what was asked for is wrong or missing, which MCP answers as invalid
// params (a resource not found too, as the SDK sends it); any other client
// error is an invalid request.
const CLIENT_ERRORS = Object.freeze({
  400: ProtocolErrorCode.InvalidParams,
  404: ProtocolErrorCode.InvalidParams,
  422: ProtocolErrorCode.InvalidParams,
});

/**
 * What the assistant may be told of a failure: a ProtocolError as the
 * handler threw it, or a refusal of a service (`isRefusal`), as the MCP
 * error of its status, labelled with its code. Anything else is not for
 * the assistant.
 *
 * @param {Error} error
 * @returns {ProtocolError|null}
 */
function toldToAssistant(error) {
  if (error instanceof ProtocolError) return error;
  if (isRefusal(error)) {
    return new ProtocolError(
      CLIENT_ERRORS[error.status] || ProtocolErrorCode.InvalidRequest,
      labelledText(error.message, codeOfStatus(error)),
      detailsOf(error)
    );
  }
  return null;
}

/**
 * A tool's answer to a request a service refused (`isRefusal`): its message
 * and what it carries besides.
 *
 * @param {Error} error
 * @returns {Object} the tool result
 */
function refused(error) {
  return failure(codeOfStatus(error), error.message, detailsOf(error));
}

// What a search out of its time answers (ADR 0007), in list_mailings and in
// search alike: a search to narrow, which the assistant can act on.
const SEARCH_TOO_LONG =
  'The search took too long: narrow it down, with more filters or more precise words.';

/**
 * The answer to a search the database could not finish in its time; any
 * other error is thrown again.
 *
 * @param {Error} error
 * @returns {Object} the tool result
 */
function tooLongSearch(error) {
  if (error && error.message === ERROR_CODES.SEARCH_TIMEOUT) {
    return failure(REFUSAL_CODES.SEARCH_TOO_LONG, SEARCH_TOO_LONG);
  }
  throw error;
}

module.exports = {
  isRefusal,
  refused,
  toldToAssistant,
  tooLongSearch,
};
