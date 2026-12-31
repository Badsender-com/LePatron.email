'use strict';

const { ACTIONS, definitionOf } = require('./actions');
const { createProposalsSession } = require('./sessions/proposals');
const { createCorrectionsSession } = require('./sessions/corrections');
const { createAnalysisSession } = require('./sessions/analysis');
const { createRephrasingSession } = require('./sessions/rephrasing');

/**
 * The steps of one AI action, outside any component, so that the AI panel only
 * renders them (ADR 0010). Each family of actions has its own steps (ADR 0010,
 * amended by #1192): "proposals" asks, lets the user pick and apply;
 * "corrections" corrects the email one change at a time; "analysis" only
 * reads it (ADR 0042); "rephrasing" writes a text another way (ADR 0043).
 */
const FAMILIES = {
  proposals: createProposalsSession,
  corrections: createCorrectionsSession,
  analysis: createAnalysisSession,
  rephrasing: createRephrasingSession,
};

const EMAIL = Object.freeze({ kind: 'email' });

/**
 * @param {{
 *   action: string,
 *   target?: Object,
 *   api: Object,
 *   editor: Object,
 *   definitions?: Array,
 *   wait?: Function,
 * }} params
 */
function createActionSession({
  action,
  target = EMAIL,
  api,
  editor,
  definitions = ACTIONS,
  wait,
}) {
  const definition = definitionOf(action, definitions);
  if (!definition) throw new Error(`Unknown AI action "${action}"`);
  const create = FAMILIES[definition.family];
  if (!create) {
    throw new Error(`No steps for the "${definition.family}" family of AI actions`);
  }
  return create({ definition, target, api, editor, wait });
}

module.exports = { createActionSession, FAMILIES };
