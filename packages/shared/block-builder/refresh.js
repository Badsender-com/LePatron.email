'use strict';

// A saved composed block, brought to the current generator before it is
// inserted (ADR 0027).
//
// The server regenerates any composed block whose pair is not already stored
// on the email, at the save (mailing/builder-block-integrity.js). A block from
// the library was therefore always going to be rebuilt — but silently, after
// the canvas had shown what an earlier generator wrote, and with a stored
// version still naming that earlier generator. Rebuilding its markup here,
// with the same generator and from the same reading of the same state, is what
// makes the canvas show what will be stored, and the save find nothing to
// change. That holds even when the entry was saved from this very email: the
// refreshed pair is a new pair, rebuilt by the server into what the canvas
// already shows.
//
// The composition itself is kept as written (ADR 0025): what the author's
// editor wrote is what the next editor reads. Its shape, its widths, the
// elements and fields this version does not know all stay; only its generator
// stamp moves, and never backwards — a composition written by a newer
// generator keeps saying so.

const { generate, GENERATOR_VERSION } = require('./generate.js');
const { readState } = require('./state.js');

const VERSION_FORMAT = /^\d+(\.\d+)*$/;

const versionParts = (version) =>
  typeof version === 'string' && VERSION_FORMAT.test(version)
    ? version.split('.').map(Number)
    : null;

/**
 * Whether a stored generator version is at least the current one. Anything
 * that is not a version is behind.
 *
 * @param {*} version
 * @returns {boolean}
 */
function isCurrentOrNewer(version) {
  const stored = versionParts(version);
  if (!stored) return false;
  const current = versionParts(GENERATOR_VERSION);
  const length = Math.max(stored.length, current.length);
  for (let index = 0; index < length; index += 1) {
    const difference = (stored[index] || 0) - (current[index] || 0);
    if (difference !== 0) return difference > 0;
  }
  return true;
}

/**
 * The stored state with the current generator stamped on it, and nothing
 * else changed.
 *
 * @param {string} serialised a state parseState reads
 * @returns {string}
 */
function stamped(serialised) {
  const stored = JSON.parse(serialised);
  if (isCurrentOrNewer(stored.gen)) return serialised;
  return JSON.stringify({ ...stored, gen: GENERATOR_VERSION });
}

/**
 * @param {{builderState: string, builderHtml: string}} pair a stored composed
 *   block's state and markup
 * @returns {{builderState: string, builderHtml: string}} the pair with its
 *   markup rebuilt by the current generator and its state stamped with it, or
 *   the pair as it was when there is nothing to rebuild from — the server
 *   then judges it at the save, as it always has. An empty composition
 *   generates no markup, here as on the server.
 */
function refreshForInsertion(pair) {
  const { state, empty } = readState(pair.builderState);
  if (empty) return { builderState: pair.builderState, builderHtml: '' };
  if (!state) return pair;

  return {
    builderState: stamped(pair.builderState),
    builderHtml: generate(state),
  };
}

module.exports = { refreshForInsertion };
