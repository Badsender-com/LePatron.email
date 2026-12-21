'use strict';

const { z } = require('zod');

const skillInvocation = require('../ai-skill/services/skill-invocation.service.js');
const AIFeatureTypes = require('../constant/ai-feature-type.js');
const {
  RESTITUTIONS,
  emailReadingSchema,
} = require('../ai-skill/schemas/mailbox-summary.js');
const {
  readRequest,
  prepare,
  toSkillExpertise,
  toConsumed,
  toHttpError,
} = require('./invocation-context.js');

/**
 * The mailbox summary simulation (ADR 0042): what the summaries of Apple Mail,
 * Gmail and Outlook would keep of an email, an analysis of text generation.
 *
 * The editor sends the email reading it measured: what a mailbox reads, where
 * each block sits, which button is the main one. The skill only simulates;
 * the code puts its answer in the order the panel shows it. Nothing is
 * stored: the panel shows the answer once.
 */

// The four restitutions and the diagnosis take a reasoning model longer than
// a subject: the ceiling of one request, not a wait.
const SIMULATION_TIMEOUT_MS = 90 * 1000;

const requestSchema = z
  .object({
    mailingId: z.string().min(1),
    reading: emailReadingSchema,
  })
  .strict();

const inOrder = (simulations) =>
  RESTITUTIONS.map((restitution) =>
    simulations.find((simulation) => simulation.restitution === restitution)
  );

// The sections of an expertise, as it writes them: `## [id] Title`.
const SECTION = /^##\s*\[([^\]\n]+)\]\s*(.+)$/gm;

/** The title of each rule the expertises read hold, by its id. */
function rulesOf(expertise) {
  const rules = new Map();
  expertise.forEach(({ body }) => {
    for (const [, id, title] of String(body || '').matchAll(SECTION)) {
      if (!rules.has(id.trim())) rules.set(id.trim(), title.trim());
    }
  });
  return rules;
}

/**
 * Each fact at risk with the rules that fix it, by their title. A rule the
 * expertises do not hold is dropped: the model may name one that does not
 * exist, the panel never shows it. The fact is kept.
 */
function withRules(factsAtRisk, rules) {
  return factsAtRisk.map(({ ruleIds, ...fact }) => ({
    ...fact,
    rules: [...new Set(ruleIds)]
      .filter((id) => rules.has(id))
      .map((id) => ({ id, title: rules.get(id) })),
  }));
}

/**
 * @param {{ user: Object, body: Object }} params
 * @returns {Promise<{ simulations: Object[], unread: Object[], factsAtRisk: Object[] }>}
 */
async function simulateMailboxSummary({ user, body }) {
  const request = readRequest(requestSchema, body);
  const prepared = await prepare({
    user,
    mailingId: request.mailingId,
    scope: 'resume-messagerie',
  });
  const { expertise } = prepared;

  let result;
  try {
    result = await skillInvocation.invoke({
      skillId: 'qc.simulation-resume',
      featureType: AIFeatureTypes.TEXT_GENERATION,
      invocationSource: 'text-generation.mailbox-summary',
      groupId: prepared.groupId,
      userId: user.id,
      input: {
        reading: request.reading,
        expertise: expertise.map(toSkillExpertise),
      },
      expertiseConsumed: expertise.map(toConsumed),
      options: { timeoutMs: SIMULATION_TIMEOUT_MS },
    });
  } catch (err) {
    throw toHttpError(err);
  }

  const { output } = result;
  return {
    simulations: inOrder(output.simulations),
    // What the mailboxes do not read, and the information it carries.
    unread: output.unread,
    factsAtRisk: withRules(output.factsAtRisk, rulesOf(expertise)),
  };
}

module.exports = { simulateMailboxSummary };
