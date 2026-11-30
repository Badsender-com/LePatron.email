'use strict';

/**
 * The name the template gives a block type (« Cover »), in the user's
 * language, as the settings title it: the one rule for the left bar's cards
 * and the right panels' block names. Empty when the template names the type
 * not, each caller choosing what to show instead.
 *
 * @param {Object} viewModel reads `templateBlockNames` and `ut`
 * @param {string} type a block type (`largecoverBlock`)
 * @returns {string}
 */
function templateBlockName(viewModel, type) {
  const names = viewModel.templateBlockNames || {};
  const name = names[type];
  if (!name || typeof viewModel.ut !== 'function') return '';
  return viewModel.ut('template', name);
}

module.exports = { templateBlockName };
