'use strict';

// The texts a publication from an assistant takes (ADR 0019, ADR 0031): the
// changelog, the release notes and the pitch, what the publication refuses
// of them said as sentences, and the digest of them the key binds.

const crypto = require('crypto');
const createError = require('http-errors');
const ERROR_CODES = require('../constant/error-codes.js');

// What the publication refuses of its texts, as sentences: the back office
// translates the codes, an assistant reads the refusal as it is.
const TEXTS_REFUSED = new Map([
  [
    ERROR_CODES.RELEASE_NOTE_REQUIRED,
    () =>
      'A release note (releaseNotes) is required to publish a version: what changes for whoever uses it.',
  ],
  [
    ERROR_CODES.CHANGELOG_REQUIRED,
    () =>
      'A changelog is required to publish a version: how and why it was written.',
  ],
  [
    ERROR_CODES.SKILL_PITCH_TOO_LONG,
    ({ max }) =>
      `The pitch is limited to ${max} characters: give a shorter one.`,
  ],
  [
    ERROR_CODES.RELEASE_NOTE_TOO_LONG,
    ({ max }) =>
      `The release note (releaseNotes) is limited to ${max} characters: give a shorter one.`,
  ],
]);

function toldOfTexts(err) {
  if (!TEXTS_REFUSED.has(err.message)) return err;
  const sentence = TEXTS_REFUSED.get(err.message)(err);
  return createError(err.status, sentence, err.max ? { max: err.max } : {});
}

// The changelog and release notes the publication takes: the assistant's, or
// the draft's. Every version needs both, as in the back office (ADR 0031).
// The pitch rides along when the assistant gives one (ADR 0031).
function textsOf(args, draft) {
  return {
    changelog: args.changelog || draft.changelog || undefined,
    releaseNotes: args.releaseNotes || draft.releaseNotes || undefined,
    ...(args.pitch !== undefined && { pitch: args.pitch }),
  };
}

// What the key binds of them, so the second call publishes what was checked.
const termsOf = ({ changelog, releaseNotes, pitch }) =>
  crypto
    .createHash('sha256')
    .update(
      JSON.stringify([
        changelog || '',
        releaseNotes || '',
        ...(pitch === undefined ? [] : [pitch]),
      ])
    )
    .digest('base64url');

module.exports = { toldOfTexts, textsOf, termsOf };
