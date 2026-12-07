'use strict';

// The key of a change of audience (ADR 0019): what the check of set_audience
// binds, given back by an assistant, or by the client as the state of the
// person's form (ADR 0035), and checked before the change is applied.

const createError = require('http-errors');
const {
  versionLabel: label,
} = require('../ai-skill/services/version-helpers.js');
const { keyOf, claimsOf, isExpired } = require('./mcp-confirmation.js');
const { REFUSAL_CODES } = require('./mcp-refusal-codes.js');

// A key refused or expired: one code, whichever (ADR 0036).
const AS_CONFIRMATION = { refusalCode: REFUSAL_CODES.INVALID_CONFIRMATION };

const PURPOSE = 'mcp-audience';

const isoOf = (date) => (date ? new Date(date).toISOString() : null);

// What the key binds: the change asked, and the item it was checked on, as
// it was then: any write since, a change of audience undone included, makes
// the key fail.
const claimsFor = (
  { kind, id, audience, pitch },
  { doc, active, toOpen },
  user
) => ({
  kind,
  id,
  audience,
  pitch: pitch ?? null,
  open: toOpen,
  from: doc.audience,
  reads: active ? label(active) : null,
  updatedAt: isoOf(doc.updatedAt),
  by: String(user.id),
});

const changedSince = (id) =>
  createError(
    409,
    `"${id}" changed after the check: call set_audience without a confirmation to check it again.`
  );

function assertKey(key, expected) {
  const claims = claimsOf(PURPOSE, key);
  const sameChange =
    claims &&
    ['kind', 'id', 'audience', 'pitch', 'by'].every(
      (field) => claims[field] === expected[field]
    ) &&
    JSON.stringify(claims.open) === JSON.stringify(expected.open);
  if (!sameChange) {
    throw createError(
      400,
      'This confirmation key was not given for this change: call set_audience without one to check it first.',
      AS_CONFIRMATION
    );
  }
  if (isExpired(claims)) {
    throw createError(
      409,
      'This confirmation key has expired: call set_audience without one to check the change again.',
      AS_CONFIRMATION
    );
  }
  if (
    ['from', 'reads', 'updatedAt'].some(
      (field) => claims[field] !== expected[field]
    )
  ) {
    throw changedSince(expected.id);
  }
}

/**
 * The key of the change checked, valid an hour.
 *
 * @param {Object} expected what `claimsFor` answers
 * @returns {string}
 */
const keyFor = (expected) => keyOf(PURPOSE, expected);

module.exports = { keyFor, claimsFor, changedSince, assertKey };
