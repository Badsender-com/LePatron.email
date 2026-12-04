'use strict';

// The user's confirmation (ADR 0035): when the client can show a form, the
// server asks the person itself before it publishes, opens or reports, and
// acts on their yes only. In the 2026 protocol the form rides the call: the
// tool answers that it needs the person's input, with the form and a state,
// and the client calls again with the answer and that state. The state comes
// back from outside: each tool checks it as a confirmation key.

const {
  inputRequired,
  CLIENT_CAPABILITIES_META_KEY,
} = require('@modelcontextprotocol/server');
const { success } = require('./mcp-identity.js');

// The name of the form among what the tool asks, and of its one field.
const INPUT = 'confirmation';
const FIELD = 'confirm';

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
 * The tool's answer that asks the person: a message and one yes-or-no
 * field, with the state the client sends back with their answer.
 *
 * @param {{ message: string, title: string }} form in the account's language
 * @param {string} state what the next call checks, as a confirmation key
 * @returns {Object} the tool result
 */
function ask({ message, title }, state) {
  return inputRequired({
    inputRequests: {
      [INPUT]: inputRequired.elicit({
        message,
        requestedSchema: {
          type: 'object',
          properties: { [FIELD]: { type: 'boolean', title } },
          required: [FIELD],
        },
      }),
    },
    requestState: state,
  });
}

/**
 * What the person answered to the form: null when the call carries no
 * answer, true on a yes only. A no, a form declined or cancelled is false.
 *
 * @param {Object} [ctx] the tool's request context
 * @returns {boolean|null}
 */
function answerOf(ctx) {
  const response = ctx?.mcpReq?.inputResponses?.[INPUT];
  if (!response) return null;
  return response.action === 'accept' && response.content?.[FIELD] === true;
}

/**
 * The state the client sent back with the person's answer.
 *
 * @param {Object} [ctx] the tool's request context
 * @returns {string|undefined}
 */
const stateOf = (ctx) => ctx?.mcpReq?.requestState?.();

/**
 * Whether a tool's answer asks the person, and goes to the client as it is.
 *
 * @param {Object} answer
 * @returns {boolean}
 */
const isAsking = (answer) => answer?.resultType === 'input_required';

/**
 * A tool's answer, or the form it asks, which goes to the client as it is.
 *
 * @param {Object} answer
 * @returns {Object} the tool result
 */
const answerOrForm = (answer) => (isAsking(answer) ? answer : success(answer));

/**
 * The language of the form: the person's LePatron account's, French unless
 * it is English.
 *
 * @param {{ lang?: string }} user
 * @returns {'fr'|'en'}
 */
const languageOf = (user) => (user?.lang === 'en' ? 'en' : 'fr');

module.exports = {
  canAsk,
  ask,
  answerOf,
  stateOf,
  isAsking,
  answerOrForm,
  languageOf,
};
