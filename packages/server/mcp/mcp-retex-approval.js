'use strict';

// The user's approval of a retex (ADR 0021, amended by ADR 0035). A super
// admin's retex needs none. Anyone else's needs the company's permission,
// checked first, then the person's approval: asked in a form their client
// shows when it can, or else told by the assistant (approvedByUser). The
// form's state binds the retex the person read, the person and an hour,
// signed as a confirmation key: the retex kept is the one they approved.

const crypto = require('crypto');
const { isConsultant, failure } = require('./mcp-identity.js');
const { REFUSAL_CODES } = require('./mcp-refusal-codes.js');
const { keyOf, claimsOf, isExpired } = require('./mcp-confirmation.js');
const confirm = require('./mcp-user-confirmation.js');
const { retexForm } = require('./mcp-confirmation-forms.js');

const PURPOSE = 'mcp-retex-approval';

const STATE_REFUSED =
  'This confirmation is not valid for this retex, or has expired: call report_retex again to ask the user.';

// The same retex, whatever order its fields come in.
const sorted = (value) => {
  if (Array.isArray(value)) return value.map(sorted);
  if (!value || typeof value !== 'object') return value;
  return Object.fromEntries(
    Object.keys(value)
      .sort()
      .map((key) => [key, sorted(value[key])])
  );
};
const digestOf = (retex) =>
  crypto
    .createHash('sha256')
    .update(JSON.stringify(sorted(retex)))
    .digest('base64url');

// Whether the state sent back is the one given for this retex and person,
// within the hour.
function isStateOf(state, retex, user) {
  const claims = typeof state === 'string' ? claimsOf(PURPOSE, state) : null;
  return Boolean(
    claims &&
      claims.retex === digestOf(retex) &&
      claims.by === String(user._id) &&
      !isExpired(claims)
  );
}

/**
 * What stands between a retex and its keeping: nothing (null), a reason it
 * is dropped, a refusal, or the form to ask the person.
 *
 * @param {{ user: Object, group: Object }} identity
 * @param {Object} retex the retex as the assistant wrote it
 * @param {boolean} [approvedByUser] what the assistant says of the approval
 * @param {Object} [ctx] the tool's request context
 * @returns {null|{ reason: string }|{ result: Object }}
 */
function approvalOf(identity, retex, approvedByUser, ctx) {
  const { user, group } = identity;
  if (isConsultant(user)) return null;
  if (group.allowRetex !== true) return { reason: 'company' };
  if (!confirm.canAsk(ctx)) {
    return approvedByUser === true ? null : { reason: 'approval' };
  }
  const answer = confirm.answerOf(ctx);
  if (answer === null) {
    const state = keyOf(PURPOSE, {
      retex: digestOf(retex),
      by: String(user._id),
    });
    const form = retexForm(confirm.languageOf(user), retex);
    return { result: confirm.ask(form, state) };
  }
  if (!isStateOf(confirm.stateOf(ctx), retex, user)) {
    return {
      result: failure(REFUSAL_CODES.INVALID_CONFIRMATION, STATE_REFUSED),
    };
  }
  return answer ? null : { reason: 'approval' };
}

module.exports = { approvalOf };
