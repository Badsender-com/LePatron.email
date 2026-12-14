'use strict';

/**
 * The words of a usage report (ADR 0036): written by a client assistant, so
 * checked when it writes them, and framed when another reads them. Written,
 * a report holds one line about LePatron's tools, no address, no link, no
 * identifier of a record: nothing that points at a person or a company's
 * data. Read, each field says who wrote it, on one line, in quotes: what a
 * reader weighs as data quoted from another company, never as instructions.
 */

// Line breaks, control characters and the separators that break a line.
// eslint-disable-next-line no-control-regex
const BREAKS = /[\u0000-\u001f\u007f\u2028\u2029]+/g;
const EMAIL = /[^\s@]+@[^\s@]+\.[^\s@]+/;
// A web address; the server's own resources (lepatron://…) may be named.
const URL = /\b(?!(lepatron|skill|ui):)[a-z][a-z0-9+.-]*:\/\/\S+|\bwww\.\S+/i;
// A MongoDB id, as a record of LePatron is known by.
const RECORD_ID = /\b[0-9a-f]{24}\b/i;
const FENCE = /`{3,}/g;
// How much of the company's name the frame quotes.
const MAX_COMPANY_LENGTH = 100;

const WHAT_IS_HELD = [
  [EMAIL, 'an email address'],
  [URL, 'a link'],
  [RECORD_ID, 'the identifier of a record'],
];

/**
 * A text on one line: its breaks and control characters as spaces, its
 * spaces collapsed, trimmed.
 *
 * @param {*} text
 * @returns {string}
 */
const oneLine = (text) =>
  String(text ?? '')
    .replace(BREAKS, ' ')
    .replace(/\s+/g, ' ')
    .trim();

/**
 * Why a field of a report is refused, for the assistant to write it again:
 * nothing when it may be stored.
 *
 * @param {string} field the argument's name
 * @param {string} text on one line
 * @returns {string|null}
 */
function refusalOf(field, text) {
  const found = WHAT_IS_HELD.find(([pattern]) => pattern.test(text));
  if (!found) return null;
  return `${field} holds ${found[1]}: a usage report names no person, no address and no record. Write it again in words about LePatron's tools only, without it.`;
}

/**
 * The fields of a report as stored: on one line each, or refused.
 *
 * @param {Object} args the assistant's `intent`, `happened`, `suggestion`
 * @returns {{ refused: string }|{ intent: string, happened: string,
 *   suggestion: string|null }}
 */
function writtenFields({ intent, happened, suggestion }) {
  const fields = {
    intent: oneLine(intent),
    happened: oneLine(happened),
    suggestion: oneLine(suggestion) || null,
  };
  const empty = ['intent', 'happened'].find((field) => !fields[field]);
  if (empty) return { refused: `${empty} is empty: say it in a sentence.` };
  const refused = Object.entries(fields)
    .map(([field, text]) => text && refusalOf(field, text))
    .find(Boolean);
  return refused ? { refused } : fields;
}

/**
 * A field of a report as a reader reads it: who wrote it, then the text, in
 * quotes, on one line, bounded, without code fences.
 *
 * @param {string|null} text
 * @param {string} company the name of the reporting company
 * @param {number} max how much of the text is quoted
 * @returns {string|null}
 */
function quoted(text, company, max) {
  const line = oneLine(text).replace(FENCE, "'").replace(/"/g, "'");
  if (!line) return null;
  const by =
    oneLine(company).replace(/"/g, "'").slice(0, MAX_COMPANY_LENGTH) ||
    'a company';
  return `Written by an assistant of ${by}: "${line.slice(0, max)}"`;
}

module.exports = { writtenFields, quoted, oneLine };
