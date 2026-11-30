'use strict';

const { BadRequest } = require('http-errors');

const ERROR_CODES = require('../constant/error-codes.js');
const { descriptorOf } = require('../mailing/synthetic-block-guard.js');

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

module.exports = { assertSyntheticBlockAtRootOnly };
