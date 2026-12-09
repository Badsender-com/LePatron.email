'use strict';

const { availableActions } = require('./action-registry');

/**
 * Whether this user may run the text generation actions on this email, as the
 * server says before the editor starts (`canUseTextGeneration`, ADR 0020): the
 * feature on for the company billed, the capability the text generation routes
 * ask for, the right to write where the email lives. A reviewer sees no AI action
 * rather than a refusal.
 *
 * The one condition of the « Actions IA » button, the panel and the action
 * registry's context (ext/ai-panel/editor-access.js), which the field icons
 * follow. Known at once: nothing waits for the current user, so the button
 * never appears late.
 *
 * @param {Object} vm the editor view-model
 * @returns {boolean}
 */
function canUseTextGeneration(vm) {
  return Boolean(vm.metadata && vm.metadata.canUseTextGeneration);
}

/**
 * Whether text generation offers an AI action on a kind of target: the registry
 * asked with what the server sent alone, the flag of this user on this email
 * and the skills that run for the company billed. For what is built once, when
 * the editor starts, as the text editor's toolbar.
 *
 * @param {Object} [metadata] the editor metadata
 * @param {string} kind a target kind (ext/ai-panel/targets.js)
 * @returns {boolean}
 */
function companyOffersOn(metadata, kind) {
  if (!metadata) return false;
  const context = {
    textGeneration: Boolean(metadata.canUseTextGeneration),
    skills: metadata.textGenerationSkills || [],
  };
  return availableActions({ kind }, context).actions.length > 0;
}

module.exports = { canUseTextGeneration, companyOffersOn };
