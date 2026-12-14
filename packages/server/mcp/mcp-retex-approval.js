'use strict';

// The user's approval of a retex (ADR 0021, amended by ADR 0035), once the
// company's permission and its daily cap are checked: asked in a form their
// client shows when it can, or else told by the assistant (approvedByUser).
// The form is asked on a digest of the retex the person reads, so the retex
// kept is the one they approved; its state serves once.

const crypto = require('node:crypto');
const confirm = require('./mcp-user-confirmation.js');
const { retexForm } = require('./mcp-retex-form.js');
const { admitRetexForm } = require('./mcp-retex-forms.js');
const { byCodeUnit } = require('../utils/array.js');

const TOOL = 'report_retex';

// The same retex, whatever order its fields come in.
const sorted = (value) => {
  if (Array.isArray(value)) return value.map(sorted);
  if (!value || typeof value !== 'object') return value;
  return Object.fromEntries(
    Object.keys(value)
      .sort(byCodeUnit)
      .map((key) => [key, sorted(value[key])])
  );
};
const digestOf = (retex) =>
  crypto
    .createHash('sha256')
    .update(JSON.stringify(sorted(retex)))
    .digest('base64url');

/**
 * Whether the person approves the retex: the form to ask them, a reason it
 * is dropped, or how it was approved, with the digest of the form's state
 * that approved it, which no other retex is kept on.
 *
 * @param {{ user: Object, group: Object }} identity
 * @param {Object} retex the retex as the assistant wrote it
 * @param {boolean} [approvedByUser] what the assistant says of the approval
 * @param {Object} [ctx] the tool's request context
 * @returns {Promise<{ asking: Object }|{ reason: string,
 *   confirmed?: false }|{ approvedVia: 'form'|'assistant',
 *   approvalDigest: string|null }>}
 */
async function approvalOf({ user, group }, retex, approvedByUser, ctx) {
  const said = await confirm.confirmThrough(ctx, {
    tool: TOOL,
    key: digestOf(retex),
    user,
    verify: () => undefined,
    form: () => retexForm(confirm.languageOf(user), retex),
    unasked: () => approvedByUser === true,
  });
  if (said.asking) {
    const connection = {
      userId: user.id,
      groupId: String(group._id),
      clientId: ctx?.http?.authInfo?.clientId || '',
    };
    return admitRetexForm(connection) ? said : { reason: 'limit' };
  }
  if (!said.confirmed) {
    return {
      reason: 'approval',
      ...(said.via === 'form' && { confirmed: false }),
    };
  }
  return {
    approvedVia: said.via,
    approvalDigest: said.state ? confirm.digestOf(said.state) : null,
  };
}

/**
 * The refusal of a form's answer that already approved a retex.
 *
 * @returns {Error}
 */
const approvalUsed = () => confirm.stateRefused(TOOL);

module.exports = { approvalOf, approvalUsed };
