'use strict';

const { formatBlockName, getBlockType } = require('../comments-utils.js');
const { findBlockById, goToBlock } = require('../block-navigation.js');
const { templateBlockName } = require('../block-type-name.js');

const unwrap = (value) => (typeof value === 'function' ? value() : value);

// A block id of the editor: ko_<type>_<n>. The type of a block no longer in
// the email is read from it.
const BLOCK_ID = /^ko_(.+)_\d+$/;

// The ids of the blocks of a container of the content (`xBlocks`).
function idsOf(container) {
  const value = unwrap(container);
  const blocks = (value && unwrap(value.blocks)) || [];
  return blocks.map((block) => {
    const data = unwrap(block);
    return data ? unwrap(data.id) : null;
  });
}

// The blocks of the email's main list, where a block has a place.
function mainBlockIds(viewModel) {
  try {
    return idsOf(viewModel.content().mainBlocks);
  } catch (e) {
    // A model being rebuilt: no place to give.
    return [];
  }
}

// The template's name of a type, as the left bar's cards say it; the type
// made readable when the template names it not.
function nameOfType(viewModel, type) {
  return templateBlockName(viewModel, type) || formatBlockName(type);
}

/**
 * The type of a block, as the panels name it: « Content », the template's
 * name for it when it gives one. A block no longer in the email is named
 * from its id.
 * @param {Object} viewModel
 * @param {string} blockId
 * @returns {string}
 */
function blockTypeName(viewModel, blockId) {
  const block = findBlockById(viewModel, blockId);
  if (block) return nameOfType(viewModel, getBlockType(block) || 'Block');
  const match = BLOCK_ID.exec(blockId || '');
  return match ? nameOfType(viewModel, match[1]) : blockId;
}

/**
 * The name of a block, one rule for the right panels (ADR 0020): its type
 * and its place among the email's blocks, « Content · bloc 3 ». A block
 * outside the main list (a header, a footer) by its type alone.
 * @param {Object} viewModel - reads `content()` and `t()`
 * @param {string} blockId
 * @returns {string}
 */
function blockName(viewModel, blockId) {
  const type = blockTypeName(viewModel, blockId);
  const place = mainBlockIds(viewModel).indexOf(blockId);
  if (place === -1) return type;
  return `${type} · ${viewModel.t('comments-block-place', {
    place: place + 1,
  })}`;
}

/**
 * The containers of the email (`mainBlocks`, `headerBlocks`…), as
 * findBlockById searches them, in the order of the content.
 * @param {Object} viewModel
 * @returns {Array<[string, string[]]>} [key, block ids]
 */
function containers(viewModel) {
  try {
    const content = viewModel.content();
    return Object.keys(content)
      .filter((key) => /Blocks$/.test(key))
      .map((key) => [key, idsOf(content[key])]);
  } catch (e) {
    return [];
  }
}

/**
 * The ids of the blocks of every container: changes whenever a block
 * is added, moved or deleted in any of them.
 * @param {Object} viewModel
 * @returns {string}
 */
function blocksVersion(viewModel) {
  return containers(viewModel)
    .map(([key, ids]) => `${key}:${ids.join(',')}`)
    .join(';');
}

/**
 * Wires the names and the navigation of the comments' blocks on the view
 * model, as the comments panel (in Vue) and the markers rail read them.
 * @param {Object} viewModel
 * @param {Object} ko - knockout
 */
function installCommentsBlocks(viewModel, ko) {
  viewModel.commentBlockLabel = (blockId) => blockName(viewModel, blockId);

  // Changes whenever the blocks of the email change: the panel, in Vue,
  // reads their names, and whether they exist, again.
  viewModel.commentBlocksVersion = ko.pureComputed(() =>
    blocksVersion(viewModel)
  );

  // Every block of the email, in its order.
  viewModel.commentBlockOrder = () =>
    containers(viewModel).reduce((all, [, ids]) => all.concat(ids), []);

  // Any block of the email, its header and footer included.
  viewModel.blockExists = (blockId) =>
    !blockId || Boolean(findBlockById(viewModel, blockId));

  viewModel.goToCommentBlock = (comment) => {
    if (!viewModel.blockExists(comment.blockId)) {
      viewModel.notifier.warning(viewModel.t('comments-block-deleted'));
      return;
    }
    goToBlock(viewModel, comment.blockId);
  };
}

module.exports = {
  blockName,
  blockTypeName,
  blocksVersion,
  installCommentsBlocks,
};
