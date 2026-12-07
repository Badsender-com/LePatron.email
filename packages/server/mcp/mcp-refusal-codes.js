'use strict';

/**
 * The code of a refusal (ADR 0036): stable, kept by the call log beside the
 * call's outcome, and named by a usage report. A tool's refusal ends with it,
 * as a label, so that the assistant can name it; it is never what the
 * assistant is told to do.
 */

const REFUSAL_CODES = Object.freeze({
  NOT_FOUND: 'NOT_FOUND',
  NOT_ALLOWED: 'NOT_ALLOWED',
  INVALID_ARGUMENTS: 'INVALID_ARGUMENTS',
  CONFLICT: 'CONFLICT',
  NOT_FORWARD: 'NOT_FORWARD',
  PERIOD_BACKWARDS: 'PERIOD_BACKWARDS',
  SEARCH_TOO_LONG: 'SEARCH_TOO_LONG',
  REASON_REQUIRED: 'REASON_REQUIRED',
  INVALID_CONFIRMATION: 'INVALID_CONFIRMATION',
  DRAFTS_MODE_UNAVAILABLE: 'DRAFTS_MODE_UNAVAILABLE',
  // The call refused before any tool ran: the caller may no longer use
  // LePatron through this connection, or called too often.
  ACCESS_REFUSED: 'ACCESS_REFUSED',
  RATE_LIMITED: 'RATE_LIMITED',
  // A refusal not given a code of its own yet.
  UNCODED: 'UNCODED',
});

// Where a result keeps its code: on the object only, never sent.
const CODE = Symbol('refusal code');

// What a service's refusal (`isRefusal`) is coded by, after its status.
const CODE_OF_STATUS = Object.freeze({
  400: REFUSAL_CODES.INVALID_ARGUMENTS,
  403: REFUSAL_CODES.NOT_ALLOWED,
  404: REFUSAL_CODES.NOT_FOUND,
  409: REFUSAL_CODES.CONFLICT,
});

// What the SDK throws for a tool the server does not offer the caller.
const UNKNOWN_TOOL = /Tool \S+ not found/;

// What the SDK answers to arguments its input schema refuses.
const INVALID_INPUT = /^(MCP error -?\d+: )?Input validation error/;

/**
 * A tool's answer to a request it refuses, which the assistant reads and can
 * act on, with what the refusal carries besides its message (the expertises
 * at fault, a bound) when there is any, and its code at the end.
 *
 * @param {string} code one of REFUSAL_CODES
 * @param {string} text
 * @param {Object} [details]
 * @returns {Object} the tool result
 */
function failure(code, text, details) {
  const parts = [text];
  if (details) parts.push(JSON.stringify(details));
  if (code !== REFUSAL_CODES.UNCODED) parts.push(`Code: ${code}.`);
  return {
    isError: true,
    content: [{ type: 'text', text: parts.join(' ') }],
    [CODE]: code,
  };
}

/**
 * The code of a service's refusal: the one it names (`refusalCode`), or
 * the one of its status.
 *
 * @param {Error} error a refusal (`isRefusal`)
 * @returns {string}
 */
function codeOfStatus(error) {
  return (
    error.refusalCode || CODE_OF_STATUS[error.status] || REFUSAL_CODES.UNCODED
  );
}

/**
 * The code the call log keeps of a tool's result: none for a success.
 *
 * @param {Object} [result]
 * @returns {string|null}
 */
function codeOfResult(result) {
  if (!result?.isError) return null;
  if (result[CODE]) return result[CODE];
  const text = (result.content || []).map((part) => part.text).join(' ');
  return INVALID_INPUT.test(text)
    ? REFUSAL_CODES.INVALID_ARGUMENTS
    : REFUSAL_CODES.UNCODED;
}

/**
 * The code of a call a handler threw for: a tool the caller is not offered,
 * arguments refused, or no code of its own.
 *
 * @param {Error} thrown
 * @param {Object} protocolCodes the SDK's ProtocolErrorCode
 * @returns {string}
 */
function codeOfThrown(thrown, protocolCodes) {
  if (UNKNOWN_TOOL.test(thrown?.message || '')) return REFUSAL_CODES.NOT_FOUND;
  return thrown?.code === protocolCodes.InvalidParams
    ? REFUSAL_CODES.INVALID_ARGUMENTS
    : REFUSAL_CODES.UNCODED;
}

/**
 * A tool's result as the assistant reads it: a refusal the SDK wrote, for
 * arguments its schema refused, ends with its code as the others do.
 *
 * @param {Object} [result]
 * @returns {Object} the same result
 */
function labelled(result) {
  if (!result?.isError || result[CODE]) return result;
  const code = codeOfResult(result);
  if (code === REFUSAL_CODES.UNCODED) return result;
  const content = [...(result.content || [])];
  const last = content.length - 1;
  if (last >= 0 && content[last].type === 'text') {
    content[last] = {
      ...content[last],
      text: `${content[last].text} Code: ${code}.`,
    };
  }
  return { ...result, content, [CODE]: code };
}

const KNOWN_CODES = Object.freeze(Object.values(REFUSAL_CODES));

module.exports = {
  REFUSAL_CODES,
  KNOWN_CODES,
  failure,
  codeOfStatus,
  codeOfResult,
  codeOfThrown,
  labelled,
};
