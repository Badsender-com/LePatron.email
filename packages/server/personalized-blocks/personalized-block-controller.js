'use strict';

const asyncHandler = require('express-async-handler');
const ERROR_CODES = require('../constant/error-codes.js');
const personalizedBlockService = require('./personalized-block-service');
const createHttpError = require('http-errors');
const mongoose = require('mongoose');
const { Templates } = require('../common/models.common.js');
const {
  TEMPLATE_FLAG_PROJECTION,
  syntheticBlockFlagsOf,
} = require('../mailing/synthetic-block-guard.js');
const {
  isUnreadableComposition,
} = require('../mailing/builder-block-integrity.js');
const { BLOCK_BUILDER_BLOCK } = require('../../shared/synthetic-blocks.js');
const { can } = require('../account/permissions.js');
const { CAPABILITIES } = require('../../shared/access/roles.js');

module.exports = {
  listPersonalizedBlocks: asyncHandler(listPersonalizedBlocks),
  createPersonalizedBlock: asyncHandler(createPersonalizedBlock),
  updatePersonalizedBlock: asyncHandler(updatePersonalizedBlock),
  deletePersonalizedBlock: asyncHandler(deletePersonalizedBlock),
};

/**
 * @api {get} /personalized-blocks list of personalized blocks
 * @apiPermission user
 * @apiName GetPersonalizedBlocks
 * @apiGroup PersonalizedBlocks
 *
 * @apiUse personalizedBlock
 * @apiSuccess {personalizedBlock[]} items list of personalized blocks
 */
async function listPersonalizedBlocks(req, res, next) {
  const { groupId, templateId, searchTerm } = req.query;
  if (!groupId || !templateId) {
    return next(
      new createHttpError.BadRequest(
        ERROR_CODES.GROUP_ID_AND_TEMPLATE_ID_REQUIRED
      )
    );
  }

  const personalizedBlocks = await personalizedBlockService.getPersonalizedBlocks(
    groupId,
    templateId,
    searchTerm
  );
  // A composed entry whose state cannot be read is refused at every email
  // save, whoever inserts it: it is offered to no one.
  const insertable = personalizedBlocks.filter(
    (block) => !isComposed(block) || !isUnreadableComposition(block.content)
  );
  const offersComposed =
    insertable.some(isComposed) &&
    (await offersComposedBlocks(req.user, groupId, templateId));
  return res.json({
    items: offersComposed
      ? insertable
      : insertable.filter((block) => !isComposed(block)),
  });
}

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
    throw new createHttpError.BadRequest(ERROR_CODES.INVALID_OBJECT_ID);
  }
  return mongoose.Types.ObjectId(id);
}

const isComposed = (block) =>
  Boolean(block.content) && block.content.type === BLOCK_BUILDER_BLOCK.type;

/**
 * Whether the list may offer composed blocks (ADR 0027): only those the email
 * save would accept. A composed block inserted under a template whose Block
 * Builder is off, or by someone who may not compose, is a new composition the
 * save refuses — the whole save, after the user has worked. Hidden, never
 * deleted: turning the builder back on brings them back.
 *
 * @param {Object} user
 * @param {string} groupId
 * @param {string} templateId read within the group only
 * @returns {Promise<boolean>}
 */
async function offersComposedBlocks(user, groupId, templateId) {
  if (!can(user, CAPABILITIES.BLOCK_COMPOSE)) return false;
  const template = await Templates.findOne({
    _id: objectIdOf(templateId),
    _company: objectIdOf(groupId),
  })
    .select(TEMPLATE_FLAG_PROJECTION)
    .lean();
  return syntheticBlockFlagsOf(template)[BLOCK_BUILDER_BLOCK.flag];
}

/**
 * @api {post} /personalized-blocks personalized block creation
 * @apiPermission block-library.add
 * @apiName CreatePersonalizedBlock
 * @apiGroup PersonalizedBlocks
 *
 * @apiParam (Body) {String} groupId the group of the personalized block
 * @apiParam (Body) {String} templateId the template of the personalized block
 * @apiParam (Body) {String} name name of the block
 * @apiParam (Body) {String} category category of the block
 * @apiParam (Body) {Mixed} content content of the block
 *
 * @apiUse personalizedBlock
 * @apiSuccess {personalizedBlock} personalizedBlock created
 */
async function createPersonalizedBlock(req, res, next) {
  const { groupId, templateId, name, category, content } = req.body;
  const { user } = req;

  if (!groupId || !templateId || !name || !content) {
    return next(
      new createHttpError.BadRequest(
        ERROR_CODES.MISSING_PARAMETERS_PERSONALIZED_BLOCK
      )
    );
  }

  const newPersonalizedBlock = await personalizedBlockService.addPersonalizedBlock(
    { name, category, content },
    groupId,
    templateId,
    user.id,
    { mayCompose: can(user, CAPABILITIES.BLOCK_COMPOSE) }
  );

  res.json(newPersonalizedBlock);
}

/**
 * @api {put} /personalized-blocks/:id personalized block update
 * @apiPermission block-library.manage
 * @apiName UpdatePersonalizedBlock
 * @apiGroup PersonalizedBlocks
 *
 * @apiParam {String} id ID of the personalized block
 *
 * @apiUse personalizedBlock
 * @apiSuccess {personalizedBlock} personalizedBlock updated
 */
async function updatePersonalizedBlock(req, res) {
  const { id } = req.params;
  const { groupId, ...updatedBlock } = req.body;

  try {
    const updatedBlockResult = await personalizedBlockService.updatePersonalizedBlock(
      id,
      groupId,
      updatedBlock,
      { mayCompose: can(req.user, CAPABILITIES.BLOCK_COMPOSE) }
    );
    res.json(updatedBlockResult);
  } catch (error) {
    if (error.status) {
      return res.status(error.status).send(error.message);
    }
    res.status(500).send();
  }
}

/**
 * @api {delete} /personalized-blocks/:id personalized block delete
 * @apiPermission block-library.manage
 * @apiName DeletePersonalizedBlock
 * @apiGroup PersonalizedBlocks
 *
 * @apiParam {String} id ID of the personalized block
 *
 * @apiUse personalizedBlock
 * @apiSuccess {personalizedBlock} personalizedBlock deleted
 */
async function deletePersonalizedBlock(req, res) {
  const { id } = req.params;
  const { groupId } = req.query;

  try {
    await personalizedBlockService.deletePersonalizedBlock(id, groupId);
    res.status(204).send();
  } catch (error) {
    if (error.status) {
      return res.status(error.status).send(error.message);
    }
    res.status(500).send();
  }
}
