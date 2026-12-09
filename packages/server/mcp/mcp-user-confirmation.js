'use strict';

const { REFUSAL_CODES } = require('./mcp-refusal-codes.js');

// The user's confirmation (ADR 0035): when the client can show a form, the
// server asks the person itself before it publishes, opens or reports, and
// acts on their yes only. In the 2026 protocol the form rides the call: the
// tool answers that it needs the person's input, with the form and a state,
// and the client calls again with the answer and that state. One flow for
// every tool that asks (`confirmThrough`): each brings what it checks and
// the form it shows.

const crypto = require('node:crypto');
const createError = require('http-errors');
const { z } = require('zod');
const {
  inputRequired,
  inputResponse,
  acceptedContent,
  isInputRequiredResult,
  CLIENT_CAPABILITIES_META_KEY,
} = require('@modelcontextprotocol/server');
const { success } = require('./mcp-identity.js');
const { keyOf, claimsOf, isExpired } = require('./mcp-confirmation.js');
const { resolveLanguage } = require('../utils/account-language.js');

// The name of the form among what the tool asks, and of its one field.
const INPUT = 'confirmation';
const FIELD = 'confirm';
const YES = 'yes';
const NO = 'no';
// What the person answers: a choice of two, which nothing else stands for.
const ANSWER = z.object({ [FIELD]: z.enum([YES, NO]) });

// The form's own state, which no confirmation key stands for.
const FORM_PURPOSE = 'mcp-form';

const digestOf = (value) =>
  crypto.createHash('sha256').update(String(value)).digest('base64url');

/**
 * Whether the client of this request declared the form elicitation. Only a
 * request of the 2026 protocol carries what its client can: in the 2025 one,
 * served without a session, the server cannot ask the client anything.
 *
 * @param {Object} [ctx] the tool's request context
 * @returns {boolean}
 */
function canAsk(ctx) {
  const declared =
    ctx?.mcpReq?.envelope?.[CLIENT_CAPABILITIES_META_KEY]?.elicitation;
  if (!declared) return false;
  // Declared with no mode at all, it is the form mode.
  return Boolean(declared.form) || !declared.url;
}

/**
 * The state the client sent back with the person's answer.
 *
 * @param {Object} [ctx] the tool's request context
 * @returns {string|undefined}
 */
const stateOf = (ctx) => ctx?.mcpReq?.requestState?.();

// The round of the form this call carries, whatever its client declares:
// null when it carries neither an answer nor a state. Only an accepted yes
// is a yes: a no, a form declined or cancelled, an answer without the field
// or with another value, a state with no answer, all are a no.
function roundOf(ctx) {
  const responses = ctx?.mcpReq?.inputResponses;
  const state = stateOf(ctx);
  if (inputResponse(responses, INPUT).kind === 'missing' && !state) {
    return null;
  }
  const content = acceptedContent(responses, INPUT, ANSWER);
  return { yes: content?.[FIELD] === YES, state };
}

// The state of a form: what the form was asked on (`key`, as a digest: the
// key itself stays the assistant's), the person, and an hour.
const formStateOf = (key, user) =>
  keyOf(FORM_PURPOSE, { key: digestOf(key), by: String(user.id) });

function holds(state, key, user) {
  const claims =
    typeof state === 'string' ? claimsOf(FORM_PURPOSE, state) : null;
  return Boolean(
    claims &&
      claims.key === digestOf(key) &&
      claims.by === String(user.id) &&
      !isExpired(claims)
  );
}

// One refusal for an answer that does not belong to this call.
const stateRefused = (tool) =>
  Object.assign(
    createError(
      400,
      `This confirmation is not valid for this call, or has expired: call ${tool} again from its first step to ask the user again.`
    ),
    { refusalCode: REFUSAL_CODES.INVALID_CONFIRMATION }
  );

/**
 * The tool's answer that asks the person: a message and one choice, yes or
 * no, with the state the client sends back with their answer.
 *
 * @param {{ message: string, question: string, yes: string, no: string }}
 *   form in the account's language
 * @param {string} state
 * @returns {Object} the tool result
 */
function ask({ message, question, yes, no }, state) {
  return inputRequired({
    inputRequests: {
      [INPUT]: inputRequired.elicit({
        message,
        requestedSchema: {
          type: 'object',
          properties: {
            [FIELD]: {
              type: 'string',
              title: question,
              oneOf: [
                { const: YES, title: yes },
                { const: NO, title: no },
              ],
            },
          },
          required: [FIELD],
        },
      }),
    },
    requestState: state,
  });
}

/**
 * The person's confirmation, through a form when the client can show one
 * (ADR 0035). A call without a form round: a client that cannot ask
 * confirms with what the assistant sent (`unasked`, by default `verify`
 * passing); one that can is asked, once `verify` passes. A call with a form
 * round: a no is a no, whatever its state, since nothing changes; a yes
 * counts once its state holds and `verify` passes.
 *
 * @param {Object} [ctx] the tool's request context
 * @param {Object} how
 * @param {string} how.tool the tool, named in a refusal
 * @param {string} how.key what the form is asked on: the confirmation key,
 *   or a digest of the call
 * @param {Object} how.user who confirms
 * @param {Function} how.verify checks what is confirmed, and throws when it
 *   no longer holds; what it answers is handed back
 * @param {Function} how.form builds the form, when asked, from what
 *   `verify` answered
 * @param {Function} [how.unasked] whether a client that cannot ask confirms
 * @returns {Promise<{ asking: Object }|{ confirmed: boolean,
 *   via: 'form'|'assistant', verified?: *, state?: string,
 *   stateHolds?: boolean }>} `state`: the form's, on a yes
 */
async function confirmThrough(ctx, { tool, key, user, verify, form, unasked }) {
  const round = roundOf(ctx);
  if (round && !round.yes) {
    const stateHolds = holds(round.state, key, user);
    return { confirmed: false, via: 'form', stateHolds };
  }
  if (round) {
    if (!holds(round.state, key, user)) throw stateRefused(tool);
    const verified = await verify();
    return { confirmed: true, via: 'form', verified, state: round.state };
  }
  if (!canAsk(ctx)) {
    if (unasked) return { confirmed: Boolean(unasked()), via: 'assistant' };
    return { confirmed: true, via: 'assistant', verified: await verify() };
  }
  const verified = await verify();
  return { asking: ask(await form(verified), formStateOf(key, user)) };
}

/**
 * A tool's answer, or the form it asks, which goes to the client as it is.
 *
 * @param {Object} answer
 * @returns {Object} the tool result
 */
const answerOrForm = (answer) =>
  isInputRequiredResult(answer) ? answer : success(answer);

/**
 * The language of the form: the person's LePatron account's, as the emails
 * read it.
 *
 * @param {{ lang?: string }} user
 * @returns {'fr'|'en'}
 */
const languageOf = (user) => resolveLanguage(user?.lang);

module.exports = {
  canAsk,
  confirmThrough,
  stateRefused,
  answerOrForm,
  languageOf,
  digestOf,
};
