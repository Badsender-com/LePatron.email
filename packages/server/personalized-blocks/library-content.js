'use strict';

const { BadRequest } = require('http-errors');

const ERROR_CODES = require('../constant/error-codes.js');
const { descriptorOf } = require('../mailing/synthetic-block-guard.js');
const { BLOCK_BUILDER_BLOCK } = require('../../shared/synthetic-blocks.js');

// A library entry is one block, and the synthetic-content pipeline judges it
// as that block (`asModel`): its template flag, its markup rebuilt from its
// state, the right to compose. So an entry holds a synthetic block only at
// its root, where the pipeline sees it.

/**
 * Whether a synthetic block sits anywhere in `content` but at its root.
 * Walked without recursion, so the depth of a request's JSON costs no stack.
 *
 * @param {*} content a library entry's content
 * @returns {boolean}
 */
function holdsSyntheticBlockBelowRoot(content) {
  if (!content || typeof content !== 'object') return false;
  const pending = Object.values(content);
  while (pending.length > 0) {
    const value = pending.pop();
    if (value && typeof value === 'object') {
      if (descriptorOf(value)) return true;
      Object.values(value).forEach((child) => pending.push(child));
    }
  }
  return false;
}

/**
 * @param {*} content a library entry's content
 * @throws {BadRequest} SYNTHETIC_BLOCK_NOT_AT_ROOT
 */
function assertSyntheticBlockAtRootOnly(content) {
  if (holdsSyntheticBlockBelowRoot(content)) {
    throw new BadRequest(ERROR_CODES.SYNTHETIC_BLOCK_NOT_AT_ROOT);
  }
}

// A saved block's content is the block alone: the palette builds its
// `blockInformation` from the list entry each time it lists the blocks.
const withoutBlockInformation = (content) => {
  if (!content || typeof content !== 'object' || Array.isArray(content)) {
    return content;
  }
  const { blockInformation: _blockInformation, ...block } = content;
  return block;
};

const { originProperty } = BLOCK_BUILDER_BLOCK;

/**
 * A block as the library stores it: without the library entry it was itself
 * inserted from (ADR 0027). That origin names the block it was copied from in
 * an email; kept in a new entry, it would name an entry the new one is not.
 * Dropped from any block, a template block included: no template block
 * declares it, so one inserted later would carry a property checkModel does
 * not know, and the email would open as obsolete. Dropped here rather than in
 * the editor, which the server does not trust.
 *
 * @param {Object} content one block
 * @returns {Object} the same block, without its origin
 */
function withoutOrigin(content) {
  if (!content || typeof content !== 'object' || Array.isArray(content)) {
    return content;
  }
  if (!Object.prototype.hasOwnProperty.call(content, originProperty)) {
    return content;
  }
  const { [originProperty]: _origin, ...rest } = content;
  return rest;
}

module.exports = {
  assertSyntheticBlockAtRootOnly,
  withoutBlockInformation,
  withoutOrigin,
};
