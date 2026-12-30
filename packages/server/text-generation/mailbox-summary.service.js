'use strict';

const { z } = require('zod');

const skillInvocation = require('../ai-skill/services/skill-invocation.service.js');
const AIFeatureTypes = require('../constant/ai-feature-type.js');
const {
  RESTITUTIONS,
  emailReadingSchema,
  languageSchema,
} = require('../ai-skill/schemas/mailbox-summary.js');
const {
  readRequest,
  prepare,
  compact,
  userLanguageOf,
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

// What each of the two expertises of the simulation is for (ADR 0042): how the
// mailboxes read, and how to write for them.
const READING_EXPERTISE_ID = 'qc.lecture-ia-messageries';
const WRITING_EXPERTISE_ID = 'redaction.ecrire-pour-resumes-ia';

const requestSchema = z
  .object({
    mailingId: z.string().min(1),
    reading: emailReadingSchema,
    // Known when the email carries its language; otherwise the skill detects it.
    emailLanguage: languageSchema.optional(),
  })
  .strict();

const inOrder = (simulations) =>
  RESTITUTIONS.map((restitution) =>
    simulations.find((simulation) => simulation.restitution === restitution)
  );

/** The summaries that keep each key fact, in the order the panel shows them. */
const keptInOrder = (keyFacts) =>
  keyFacts.map(({ fact, keptIn }) => ({
    fact,
    keptIn: RESTITUTIONS.filter((restitution) => keptIn.includes(restitution)),
  }));

// The sections of an expertise, as it writes them: `## [id] Title`.
const SECTION = /^##\s*\[([^\]\n]+)\]\s*(.+)$/gm;

/** The title of each rule the writing expertise holds, by its id. */
function rulesOf(expertise) {
  const rules = new Map();
  expertise.forEach(({ expertiseId, body }) => {
    if (expertiseId !== WRITING_EXPERTISE_ID) return;
    for (const [, id, title] of String(body || '').matchAll(SECTION)) {
      if (!rules.has(id.trim())) rules.set(id.trim(), title.trim());
    }
  });
  return rules;
}

/**
 * Each fact at risk with the rules that fix it, by their title. A rule the
 * writing expertise does not hold is dropped: the model may name one that does not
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
 * The date of what the simulation knows of the mailboxes: the publication of
 * the expertise on how they read, never a date the model writes. Publishing the
 * writing expertise again verifies nothing of the mailboxes.
 */
function verifiedOnOf(expertise) {
  const reading = expertise.find(
    ({ expertiseId }) => expertiseId === READING_EXPERTISE_ID
  );
  // The repository projects the active version: its activation is its
  // publication.
  if (!reading || !reading.activatedAt) return undefined;
  const date = new Date(reading.activatedAt);
  return Number.isNaN(date.getTime())
    ? undefined
    : date.toISOString().slice(0, 10);
}

/**
 * @param {{ user: Object, body: Object }} params
 * @returns {Promise<{ simulations: Object[], keyFacts: Object[], unread: Object[], factsAtRisk: Object[] }>}
 */
async function simulateMailboxSummary({ user, body }) {
  const request = readRequest(requestSchema, body);
  const prepared = await prepare({
    user,
    mailingId: request.mailingId,
    scope: 'resume-messagerie',
    language: request.emailLanguage,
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
        // The simulations in the email's language, the rest in the user's.
        ...compact({
          emailLanguage: request.emailLanguage,
          userLanguage: userLanguageOf(user),
        }),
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
    // Which summary keeps each fact that engages the brand.
    keyFacts: keptInOrder(output.keyFacts),
    // What the mailboxes do not read, and the information it carries.
    unread: output.unread,
    factsAtRisk: withRules(output.factsAtRisk, rulesOf(expertise)),
    // What weighs on this simulation of this email.
    limits: output.limits,
    ...compact({
      emailLanguage: request.emailLanguage || output.emailLanguage,
      verifiedOn: verifiedOnOf(expertise),
    }),
  };
}

module.exports = { simulateMailboxSummary };
