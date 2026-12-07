'use strict';

const { ProtocolErrorCode } = require('@modelcontextprotocol/server');

/**
 * The code of a refusal (ADR 0036): stable, kept by the call log beside the
 * call's outcome, and named by a usage report. A refusal ends with it, as a
 * label, so that the assistant can name it; it is never what the assistant
 * is told to do. One rule: the code is set where the refusal is written;
 * the status of a service's refusal is only a fallback.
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
  // A draft may cite only the retex still open (ADR 0021).
  RETEX_NOT_OPEN: 'RETEX_NOT_OPEN',
  // The server already runs as much of this work as it takes at once.
  BUSY: 'BUSY',
  // The call refused before any tool ran: the caller may no longer use
  // LePatron through this connection, or called too often.
  ACCESS_REFUSED: 'ACCESS_REFUSED',
  RATE_LIMITED: 'RATE_LIMITED',
  // Not a refusal: the server failed to answer.
  SERVER_ERROR: 'SERVER_ERROR',
  // A refusal not given a code of its own yet.
  UNCODED: 'UNCODED',
});

// Where a result keeps its code: on the object only, never sent.
const CODE = Symbol('refusal code');

// What a service's refusal (`isRefusal`) is coded by when it names no code
// of its own (`refusalCode`): its status.
const CODE_OF_STATUS = Object.freeze({
  400: REFUSAL_CODES.INVALID_ARGUMENTS,
  403: REFUSAL_CODES.NOT_ALLOWED,
  404: REFUSAL_CODES.NOT_FOUND,
  409: REFUSAL_CODES.CONFLICT,
  422: REFUSAL_CODES.INVALID_ARGUMENTS,
  429: REFUSAL_CODES.BUSY,
});

// What the SDK throws for a tool, a prompt or a resource the server does
// not offer the caller, or has turned off.
const NOT_OFFERED = /^(MCP error -?\d+: )?((Tool|Prompt|Resource|Resource template) \S+ (not found|disabled)|(Resource|Prompt) not found: )/;

// What the SDK answers to arguments its input schema refuses.
const INVALID_INPUT = /^(MCP error -?\d+: )?Input validation error/;

// The label a refusal ends with.
const LABEL = /Code: ([A-Z_]+)\.$/;

const KNOWN_CODES = Object.freeze(Object.values(REFUSAL_CODES));

// What an assistant reads at the end of a refusal, and may name in a usage
// report: every code but the one of a refusal not coded yet, which it never
// reads.
const READABLE_CODES = Object.freeze(
  KNOWN_CODES.filter((code) => code !== REFUSAL_CODES.UNCODED)
);

// What a failure the server did not expect answers, which says nothing of
// the server.
const SERVER_FAILED =
  'LePatron could not answer this request. Try again later.';

/**
 * A text ending with the label of its code, but for a refusal not coded yet.
 *
 * @param {string} text
 * @param {string} code one of REFUSAL_CODES
 * @returns {string}
 */
function labelledText(text, code) {
  return code === REFUSAL_CODES.UNCODED ? text : `${text} Code: ${code}.`;
}

// The code a text is labelled with, when it is one of the server's.
function labelOf(text) {
  const [, code] = LABEL.exec(String(text || '')) || [];
  return KNOWN_CODES.includes(code) ? code : null;
}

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
  return {
    isError: true,
    content: [{ type: 'text', text: labelledText(parts.join(' '), code) }],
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

// The code of an error's text: its label, the SDK's own refusals, or none.
function codeOfText(text) {
  if (labelOf(text)) return labelOf(text);
  if (NOT_OFFERED.test(text)) return REFUSAL_CODES.NOT_FOUND;
  if (INVALID_INPUT.test(text)) return REFUSAL_CODES.INVALID_ARGUMENTS;
  return null;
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
  return codeOfText(text) || REFUSAL_CODES.UNCODED;
}

/**
 * The code of a call a handler threw for: the label its message ends with,
 * something the server does not offer, arguments refused, a failure of the
 * server, or no code of its own.
 *
 * @param {Error} thrown
 * @returns {string}
 */
function codeOfThrown(thrown) {
  const code = codeOfText(thrown?.message || '');
  if (code) return code;
  if (thrown?.code === ProtocolErrorCode.InvalidParams) {
    return REFUSAL_CODES.INVALID_ARGUMENTS;
  }
  return thrown?.code === ProtocolErrorCode.InternalError
    ? REFUSAL_CODES.SERVER_ERROR
    : REFUSAL_CODES.UNCODED;
}

/**
 * A tool's result as the assistant reads it: a refusal the SDK wrote, for
 * arguments its schema refused or a tool it does not offer, ends with its
 * code as the others do.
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
  if (
    last >= 0 &&
    content[last].type === 'text' &&
    !labelOf(content[last].text)
  ) {
    content[last] = {
      ...content[last],
      text: labelledText(content[last].text, code),
    };
  }
  return { ...result, content, [CODE]: code };
}

module.exports = {
  REFUSAL_CODES,
  KNOWN_CODES,
  READABLE_CODES,
  SERVER_FAILED,
  failure,
  labelledText,
  codeOfStatus,
  codeOfResult,
  codeOfThrown,
  labelled,
};
