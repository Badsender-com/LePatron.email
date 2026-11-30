'use strict';

const mongoose = require('mongoose');
const { BadRequest } = require('http-errors');

const ERROR_CODES = require('../constant/error-codes.js');
const { Templates } = require('../common/models.common.js');
const {
  descriptorOf,
  TEMPLATE_FLAG_PROJECTION,
  syntheticBlockFlagsOf,
} = require('../mailing/synthetic-block-guard.js');
const {
  isUnreadableComposition,
} = require('../mailing/builder-block-integrity.js');
const { BLOCK_BUILDER_BLOCK } = require('../../shared/synthetic-blocks.js');
const { can } = require('../account/permissions.js');
const { CAPABILITIES } = require('../../shared/access/roles.js');

// The library list offers only the entries the email save would accept
// (ADR 0027). An entry inserted that the save refuses costs the whole save,
// after the user has worked. Hidden, never deleted: turning a flag back on
// brings its entries back.
//
// - An entry holding a synthetic block is offered only while that block's own
//   template flag is on: the HTML code block by its flag, the composed block
//   by the Block Builder's, each on its own.
// - A composed entry also needs `block.compose`, and a state that can be read:
//   an unreadable one is refused at every save, whoever inserts it.
// - Any other entry is always offered.

/**
 * An id from the request, as an ObjectId: the template is read with ids of
 * that type only, whatever was checked before this.
 *
 * @param {*} id
 * @returns {mongoose.Types.ObjectId}
 * @throws {BadRequest} INVALID_OBJECT_ID
 */
function objectIdOf(id) {
  if (typeof id !== 'string' || !mongoose.isValidObjectId(id)) {
    throw new BadRequest(ERROR_CODES.INVALID_OBJECT_ID);
  }
  return mongoose.Types.ObjectId(id);
}

const syntheticOf = (entry) => descriptorOf(entry && entry.content);

const isComposed = (entry) =>
  syntheticOf(entry)?.type === BLOCK_BUILDER_BLOCK.type;

/**
 * @param {Object} entry a library entry
 * @param {boolean} mayCompose
 * @returns {boolean} whether the entry may be offered, its template flag aside
 */
const insertableByUser = (entry, mayCompose) =>
  !isComposed(entry) || (mayCompose && !isUnreadableComposition(entry.content));

async function templateFlags(groupId, templateId) {
  const template = await Templates.findOne({
    _id: objectIdOf(templateId),
    _company: objectIdOf(groupId),
  })
    .select(TEMPLATE_FLAG_PROJECTION)
    .lean();
  return syntheticBlockFlagsOf(template);
}

/**
 * The entries of the list the user may insert under this template, in the
 * order given. The template is read within the group, and only when a
 * synthetic entry is left to judge.
 *
 * @param {Object} params
 * @param {Object[]} params.entries the library entries, in list order
 * @param {Object} params.user
 * @param {string} params.groupId
 * @param {string} params.templateId
 * @returns {Promise<Object[]>}
 */
async function offeredEntries({ entries, user, groupId, templateId }) {
  const mayCompose = can(user, CAPABILITIES.BLOCK_COMPOSE);
  const insertable = entries.filter((entry) =>
    insertableByUser(entry, mayCompose)
  );
  if (!insertable.some(syntheticOf)) return insertable;

  const flags = await templateFlags(groupId, templateId);
  return insertable.filter((entry) => {
    const synthetic = syntheticOf(entry);
    return !synthetic || flags[synthetic.flag];
  });
}

module.exports = { offeredEntries };
