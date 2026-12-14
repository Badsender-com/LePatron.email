'use strict';

const { isBootstrapAccount } = require('../account/bootstrap-account.js');
const permissions = require('../account/permissions.js');
const { CAPABILITIES } = require('../../shared/access/roles.js');

// Lazy require: the AI feature service reaches models.common, which reaches
// the mailing schema that requires this file.
const aiFeatureService = () => require('../ai-feature/ai-feature.service');

const idOf = (value) => (value && value._id ? value._id : value);

/**
 * The company billed for text generation on an email: the email's (ADR 0002),
 * whoever asks; a mailing created before companies were stamped on mailings
 * takes the company of its template. Its engine serves the request and its
 * skills decide the actions.
 *
 * @param {Object} mailing its `_company` populated or not
 * @param {() => (string|Object|Promise)} templateGroupId read only when the
 *   email has no company
 * @returns {Promise<string|Object|undefined>}
 */
async function billedGroupIdOf(mailing, templateGroupId) {
  return idOf(mailing._company) || idOf(await templateGroupId());
}

/**
 * What the editor knows of text generation on this email, for this user, before
 * it starts (ADR 0020): the skills that run for the company billed, and whether
 * the text generation routes would accept this user here — the feature on for
 * that company, the capability to edit the content, the right to write where
 * the email lives, and not the bootstrap account, which the routes refuse.
 *
 * @param {Object} params
 * @param {Object} params.user the request user
 * @param {Object} params.mailing the email, its `_company` populated or not
 * @param {Object} params.templateGroup the company of the email's template
 * @param {Object} params.templateFlags `getEditorFeatureFlags` of that company,
 *   reused when it is the one billed
 * @param {boolean} params.canWrite whether the user may write where the email
 *   lives
 * @returns {Promise<{textGenerationSkills: string[],
 *   canUseTextGeneration: boolean}>}
 */
async function textGenerationForEditor({
  user,
  mailing,
  templateGroup,
  templateFlags,
  canWrite,
}) {
  const billedGroupId = await billedGroupIdOf(mailing, () => templateGroup._id);
  const flags =
    String(billedGroupId) === String(templateGroup._id)
      ? templateFlags
      : await aiFeatureService().getEditorFeatureFlags({
          groupId: billedGroupId,
        });
  const canUseTextGeneration = Boolean(
    flags.hasTextGenerationFeature &&
      canWrite &&
      !isBootstrapAccount(user) &&
      permissions.can(user, CAPABILITIES.MAILING_EDIT_CONTENT)
  );
  return {
    textGenerationSkills: flags.textGenerationSkills || [],
    canUseTextGeneration,
  };
}

module.exports = { billedGroupIdOf, textGenerationForEditor };
