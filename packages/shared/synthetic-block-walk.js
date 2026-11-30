'use strict';

const {
  BLOCK_BUILDER_BLOCK,
  descriptorForType,
} = require('./synthetic-blocks.js');

// How a content model is walked for its synthetic blocks, and what identifies
// a stored composed block. In packages/shared because both sides judge the
// same blocks: the server gates and rebuilds them
// (server/mailing/synthetic-block-guard.js re-exports this walk), and the
// editor tells the server whether the composed blocks it sends are the ones it
// loaded (editor/src/js/ext/synthetic-blocks/stale-composition.js). One walk
// and one key, so the editor's word and the server's refusal cannot disagree
// on which blocks they count.

const descriptorOf = (block) =>
  block && typeof block === 'object' ? descriptorForType(block.type) : null;

/**
 * The raw markup a synthetic block holds, whoever wrote it.
 *
 * @param {Object} block
 * @returns {string}
 */
function htmlOf(block) {
  const descriptor = descriptorOf(block);
  if (!descriptor) return '';
  const html = block[descriptor.htmlProperty];
  return typeof html === 'string' ? html : '';
}

/**
 * The serialised state a synthetic block stores next to its markup, or '' for
 * a block that keeps none.
 *
 * @param {Object} block
 * @returns {string}
 */
function stateOf(block) {
  const descriptor = descriptorOf(block);
  if (!descriptor || !descriptor.stateProperty) return '';
  const state = block[descriptor.stateProperty];
  return typeof state === 'string' ? state : '';
}

/**
 * Every synthetic block of a Mosaico content model, with where it sits.
 *
 * Mosaico stores blocks in containers — `mainBlocks` by convention, but a
 * template may declare others — each a `{ blocks: [...] }` at the top level of
 * the model. Only that level is walked, so a deeply nested Mixed payload cannot
 * make this expensive, and a container other than `mainBlocks` cannot slip past.
 *
 * The position is what the translation of composed blocks keys its texts on
 * (server/translation/builder-block-texts.js); one walk for both, so the guard
 * and the translation can never disagree on which blocks a mailing holds.
 *
 * @param {Object} data mailing.data
 * @returns {Array<{container: string, index: number, block: Object}>}
 */
function locateSyntheticBlocks(data) {
  if (!data || typeof data !== 'object') return [];

  return Object.entries(data)
    .filter(([, value]) => value && Array.isArray(value.blocks))
    .reduce((found, [container, value]) => {
      value.blocks.forEach((block, index) => {
        if (descriptorOf(block)) found.push({ container, index, block });
      });
      return found;
    }, []);
}

/**
 * Every synthetic block of a Mosaico content model, in document order.
 *
 * @param {Object} data mailing.data
 * @returns {Array<Object>}
 */
function findSyntheticBlocks(data) {
  return locateSyntheticBlocks(data).map(({ block }) => block);
}

/**
 * The composed blocks of a content model, walked as every other synthetic
 * block is. One walk for the rebuild (builder-block-integrity.js), the right
 * to compose (compose-gate.js) and the editor's word on what it loaded.
 *
 * @param {Object} data mailing.data
 * @returns {Array<Object>}
 */
const composedBlocksOf = (data) =>
  findSyntheticBlocks(data).filter(
    (block) => block.type === BLOCK_BUILDER_BLOCK.type
  );

/**
 * What identifies a stored synthetic block: its markup AND its state. A
 * builder block's markup is rebuilt from its state (builder-block-integrity.js),
 * so stored markup next to another state is not the stored block. One key for
 * the guard, the rebuild and the editor, so they cannot disagree on what
 * "already stored" means.
 *
 * Serialised as a pair rather than joined on a separator: both halves come
 * from the request, so any separator can appear in them, and a stored
 * ('a<sep>b', 'c') would then share its key with a crafted ('a', 'b<sep>c') —
 * a truncated markup let through as stored.
 *
 * @param {Object} block
 * @returns {string}
 */
const pairKeyOf = (block) => JSON.stringify([htmlOf(block), stateOf(block)]);

/**
 * The pairs of the composed blocks the right to compose judges: those with
 * markup. An empty composed block renders and exports nothing, so it is
 * neither a composition nor a block someone else can have changed.
 *
 * @param {Object} data a content model
 * @returns {Array<string>}
 */
const judgedComposedPairsOf = (data) =>
  composedBlocksOf(data)
    .filter((block) => htmlOf(block) !== '')
    .map(pairKeyOf);

module.exports = {
  htmlOf,
  stateOf,
  locateSyntheticBlocks,
  findSyntheticBlocks,
  composedBlocksOf,
  pairKeyOf,
  judgedComposedPairsOf,
};
