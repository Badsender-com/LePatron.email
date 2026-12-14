'use strict';

/**
 * What the Activity page shows of a call log (ADR 0030): the status and a
 * shortened body, nothing else. A stored log holds the whole request (an
 * Authorization header, a login, a SOAP envelope) and the whole response, and
 * neither leaves the server: `logView` is the one function that builds what
 * is sent, from a whitelist, so a field added to the model later is not sent
 * by accident.
 *
 * The body is redacted before it is shortened, so that a secret the cut would
 * have split is hidden anyway: a secret is a value that follows a name
 * holding token, secret, password, api key, authorization, credential or
 * cookie (JSON, query string, form or XML), a bearer token, and an email
 * address (personal data that is no use to read the failure).
 */

const BODY_LENGTH = 256;

// What is read before shortening: enough for a secret that starts before the
// cut and ends after it.
const READ_LENGTH = 4 * BODY_LENGTH;

const HIDDEN = '[hidden]';

const NAMES =
  'token|secret|passw(?:or)?d|pwd|api[_-]?key|authorization|credential|cookie|private[_-]?key|signature|jwt|sid|otp|session';

// A name holds one of the words, with a bounded run of word characters around
// it (bounded, so that a body made of the word repeated costs little).
const SECRET_NAME = `[\\w.-]{0,30}(?:${NAMES})[\\w.-]{0,30}`;

// name, optional (escaped) quote, separator, then the value: quoted (either
// quote, escapes allowed) up to its closing quote, or bare up to the next
// delimiter.
// eslint-disable-next-line prefer-regex-literals
const PAIR = new RegExp(
  `(${SECRET_NAME}\\\\?['"]?\\s*[:=]\\s*)(\\\\?"(?:[^"\\\\]|\\\\.)*|'(?:[^'\\\\]|\\\\.)*|[^\\s,&;}<"'\\\\]+)`,
  'gi'
);
// eslint-disable-next-line prefer-regex-literals
const XML_PAIR = new RegExp(
  `(<[\\w:.-]{0,30}(?:${NAMES})[\\w:.-]{0,30}[^>]*>)([^<]+)`,
  'gi'
);
// A header written as a plain line is hidden up to the end of the line: a
// cookie holds several pairs.
const HEADER_LINE = /\b((?:set-)?cookie|authorization)[ \t]*:[ \t]*[^\r\n]+/gi;
const BEARER = /\b(Bearer|Basic)\s+\S+/gi;
// A long opaque run is a key or a token whatever its name; 32 characters
// leave the 24-character ids readable.
const OPAQUE = /[A-Za-z0-9_-]{32,}/g;
const EMAIL = /[\w.+-]+@[\w-]+(?:\.[\w-]+)+/g;

function redact(text) {
  return text
    .replace(HEADER_LINE, `$1: ${HIDDEN}`)
    .replace(BEARER, `$1 ${HIDDEN}`)
    .replace(PAIR, (_match, head, value) => {
      const quote = value.startsWith('\\"')
        ? '\\"'
        : /^["']/.test(value)
        ? value[0]
        : '';
      return `${head}${quote}${HIDDEN}`;
    })
    .replace(XML_PAIR, `$1${HIDDEN}`)
    .replace(OPAQUE, HIDDEN)
    .replace(EMAIL, '[email]');
}

/**
 * @param {*} response what the model holds, or an already shortened body
 * @returns {string} at most 256 characters, secrets hidden
 */
function bodyOf(response) {
  if (typeof response !== 'string') return '';
  return Array.from(redact(Array.from(response).slice(0, READ_LENGTH).join('')))
    .slice(0, BODY_LENGTH)
    .join('');
}

/**
 * @param {Object} log a stored log, or a view of one
 * @returns {{id: string, status: ?number, body: string, createdAt: Date}}
 */
function logView(log) {
  const status = log.responseStatus ?? log.status;
  return {
    id: String(log.id ?? log._id),
    status: Number.isInteger(status) ? status : null,
    body: bodyOf(log.response ?? log.body),
    createdAt: log.createdAt,
  };
}

module.exports = { BODY_LENGTH, logView, bodyOf };
