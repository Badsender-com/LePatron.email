'use strict';

const { Forbidden } = require('http-errors');

const ERROR_CODES = require('../constant/error-codes.js');
const {
  SYNTHETIC_BLOCKS: SHARED_SYNTHETIC_BLOCKS,
  HTML_CODE_BLOCK,
  BLOCK_BUILDER_BLOCK,
  HTML_CODE_MAX_LENGTH,
  BUILDER_STATE_MAX_LENGTH,
  SYNTHETIC_CONTENT_MAX_LENGTH,
} = require('../../shared/synthetic-blocks.js');
const {
  htmlOf,
  stateOf,
  locateSyntheticBlocks,
  findSyntheticBlocks,
  composedBlocksOf,
  pairKeyOf,
} = require('../../shared/synthetic-block-walk.js');

// Server-side guards for the synthetic blocks — the "HTML code" block and the
// block builder: where they sit in a content model, and whether the template
// allows them at all. Their size is bounded next door
// (synthetic-block-sizes.js).
//
// Permission: the block DEFINITIONS are injected into every template
// client-side, whatever the flags (see packages/editor/src/js/ext/
// synthetic-blocks/inject-synthetic-blocks.js) — gating them would make
// checkModel splice stored blocks out of existing mailings. The flags only hide
// the palette entries, so on their own they stop nobody who writes the request
// by hand. This is where they hold.
//
// The two blocks are gated INDEPENDENTLY. A client can be given the builder
// without the raw HTML block, which is exactly the client who wants the guard
// rails, so one flag must never stand in for the other.

// The descriptors come from the table the editor injects from
// (packages/shared/synthetic-blocks.js), so the property read here is the one the
// editor writes and the flag is the one the palette obeys. What only the server
// knows is added here: the error codes naming each block when it is refused —
// for its flag, and for its size. A composer told their HTML code block is too
// large, when they have none, has nothing to act on.
const ERROR_CODES_BY_TYPE = Object.freeze({
  [HTML_CODE_BLOCK.type]: {
    errorCode: ERROR_CODES.HTML_CODE_BLOCK_DISABLED,
    tooLargeErrorCode: ERROR_CODES.HTML_CODE_BLOCK_TOO_LARGE,
  },
  [BLOCK_BUILDER_BLOCK.type]: {
    errorCode: ERROR_CODES.BLOCK_BUILDER_DISABLED,
    tooLargeErrorCode: ERROR_CODES.BLOCK_BUILDER_TOO_LARGE,
  },
});

const SYNTHETIC_BLOCKS = Object.freeze(
  SHARED_SYNTHETIC_BLOCKS.map((block) =>
    Object.freeze({ ...block, ...ERROR_CODES_BY_TYPE[block.type] })
  )
);

// The projection to pass to `Templates.findById(...).select(...)`: every flag
// this module reads, and nothing else.
const TEMPLATE_FLAG_PROJECTION = Object.freeze(
  SYNTHETIC_BLOCKS.reduce((projection, block) => {
    projection[block.flag] = 1;
    return projection;
  }, {})
);

/**
 * Each synthetic block's flag on a template, by name, as a boolean: what the
 * editor reads to show each palette entry.
 *
 * @param {Object} [template] a template loaded with TEMPLATE_FLAG_PROJECTION
 * @returns {Object}
 */
const syntheticBlockFlagsOf = (template) =>
  SYNTHETIC_BLOCKS.reduce((flags, { flag }) => {
    flags[flag] = Boolean(template && template[flag]);
    return flags;
  }, {});

const descriptorOf = (block) =>
  block && typeof block === 'object'
    ? SYNTHETIC_BLOCKS.find((candidate) => candidate.type === block.type) ||
      null
    : null;

// The walk of a content model and the pair key are shared with the editor
// (packages/shared/synthetic-block-walk.js), re-exported below for the
// server's modules.

/**
 * One block — a personalized block's content — as a content model, so that
 * every walk, size and gate above applies to it unchanged.
 *
 * @param {Object} [block]
 * @returns {Object} a model holding `block`, or no block at all
 */
const asModel = (block) => ({ blocks: { blocks: block ? [block] : [] } });

/**
 * The descriptor of the first block `data` brings that its flag disallows, or
 * null.
 *
 * With a flag on, anything of that type goes. With it off, such a block is
 * refused unless its markup is already stored on the mailing, word for word.
 * That keeps every existing mailing savable when a super admin turns a flag off
 * after blocks were written — refusing them would lock their authors out of
 * their own email — while nobody can add markup, or change it, through a
 * template that does not allow it. Moving, duplicating or deleting an existing
 * block stays possible.
 *
 * An empty block is always accepted: it renders nothing and exports nothing.
 *
 * Comparison is per TYPE, not across types: markup already stored in an HTML
 * code block must not make the same markup acceptable in a builder block whose
 * flag is off.
 *
 * @param {Object} params
 * @param {Object} params.data the content about to be written
 * @param {Object} [params.previousData] the content currently stored
 * @param {Object} params.flags the template flags, by name
 * @returns {Object|null}
 */
function findDisallowedSyntheticBlock({ data, previousData, flags }) {
  const allowed = flags || {};

  const storedByType = findSyntheticBlocks(previousData).reduce(
    (byType, block) => {
      if (!byType[block.type]) byType[block.type] = new Set();
      byType[block.type].add(pairKeyOf(block));
      return byType;
    },
    {}
  );

  const offending = findSyntheticBlocks(data).find((block) => {
    const descriptor = descriptorOf(block);
    if (allowed[descriptor.flag]) return false;

    const html = htmlOf(block);
    if (html === '') return false;

    const stored = storedByType[block.type];
    return !stored || !stored.has(pairKeyOf(block));
  });

  return offending ? descriptorOf(offending) : null;
}

/**
 * Throws when `data` brings markup a template flag disallows.
 *
 * The error names the block that was refused, so a client given the builder but
 * not the raw HTML block is not told the builder is disabled.
 *
 * @param {Object} params see findDisallowedSyntheticBlock
 * @throws {Forbidden}
 */
function assertSyntheticHtmlAllowed(params) {
  const refused = findDisallowedSyntheticBlock(params);
  if (refused) throw new Forbidden(refused.errorCode);
}

/**
 * Whether a content model, or a single block, holds any synthetic block. Lets
 * callers skip loading the template flags when there is nothing to check.
 *
 * @param {Object} data mailing.data, or one block
 * @returns {boolean}
 */
function hasSyntheticBlock(data) {
  return descriptorOf(data) !== null || findSyntheticBlocks(data).length > 0;
}

module.exports = {
  descriptorOf,
  findSyntheticBlocks,
  composedBlocksOf,
  locateSyntheticBlocks,
  findDisallowedSyntheticBlock,
  assertSyntheticHtmlAllowed,
  hasSyntheticBlock,
  asModel,
  pairKeyOf,
  htmlOf,
  stateOf,
  SYNTHETIC_BLOCKS,
  TEMPLATE_FLAG_PROJECTION,
  syntheticBlockFlagsOf,
  HTML_CODE_MAX_LENGTH,
  BUILDER_STATE_MAX_LENGTH,
  SYNTHETIC_CONTENT_MAX_LENGTH,
};
