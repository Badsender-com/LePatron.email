'use strict';

const { Conflict, Forbidden } = require('http-errors');

const ERROR_CODES = require('../constant/error-codes.js');
const {
  judgedComposedPairsOf,
} = require('../../shared/synthetic-block-walk.js');

/**
 * Throws when `data` brings a composition its author may not write: a composed
 * block that is new or changed, from someone without `block.compose` (ADR 0027).
 *
 * Judged like the template flag, on the stored pair: a composed block whose
 * markup and state are already stored in the email passes, so moving,
 * duplicating and deleting composed blocks, and saving an email whose composed
 * blocks nobody touched, stay open to whoever may save the email. An empty
 * composed block renders and exports nothing, and passes too.
 *
 * The pair holds the texts as well, so a changed text counts as a composition
 * until inline editing tells the two apart (ADR 0027).
 *
 * Nothing is granted by default: anything but an explicit `true` refuses.
 *
 * A composed block changed elsewhere while the email was open (by someone
 * else, or in another tab) is refused the same way: the open editor still
 * sends the pair it loaded, which the email no longer stores. The editor says so with `composedBlocksAsLoaded` — every
 * composed block it sends is one it loaded or last saved — and the refusal then
 * names that cause. The claim comes from the request, so it is read only once
 * the refusal is decided: it picks the message, never whether the block passes.
 *
 * @param {Object} params
 * @param {Object} params.data the content about to be written
 * @param {Object} [params.previousData] the content currently stored
 * @param {boolean} params.mayCompose whether the author holds the capability
 * @param {boolean} [params.composedBlocksAsLoaded] the editor's word that it
 *   sends its composed blocks as it loaded them; only `true` counts
 * @throws {Forbidden} BLOCK_BUILDER_NOT_PERMITTED
 * @throws {Conflict} BLOCK_BUILDER_STALE
 */
function assertMayCompose({
  data,
  previousData,
  mayCompose,
  composedBlocksAsLoaded,
}) {
  if (mayCompose === true) return;

  // The pairs the editor judges too, when it says its composed blocks are as
  // loaded (stale-composition.js): one rule on both sides.
  const stored = new Set(judgedComposedPairsOf(previousData));
  const brought = judgedComposedPairsOf(data).some((pair) => !stored.has(pair));
  if (!brought) return;

  if (composedBlocksAsLoaded === true) {
    throw new Conflict(ERROR_CODES.BLOCK_BUILDER_STALE);
  }
  throw new Forbidden(ERROR_CODES.BLOCK_BUILDER_NOT_PERMITTED);
}

module.exports = { assertMayCompose };
