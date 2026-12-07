'use strict';

/**
 * The rules an assistant reads wherever it meets LePatron (ADR 0034): in the
 * server's instructions, which every client reads, in the frame of each
 * skill, and in the usage skill. Written once here, so the three never say
 * them differently.
 */

// The platform company writes in French, and keeps doing so: the assistant
// bridges.
const LANGUAGE_RULE = [
  'The skills and expertises are written in French, whatever language the user speaks.',
  "Apply them as they are, and always answer in the user's language, translating what you quote from them.",
].join(' ');

// Words of another language than the skills' match nothing.
const FRENCH_SEARCH_RULE =
  'To find a skill, search with French words, or list them all with find_skills and pick by their descriptions.';

const CHANGES_RULE =
  'To tell what is new in the skills and expertises, read list_changes: never guess a date or a reason.';

// What starts the retex loop (ADR 0021), in every client: the method lives in
// the platform's task skills, the server says when.
const RETEX_RULE =
  'When the user decides otherwise than a skill or an expertise recommends, or brings what one lacks, report it with report_retex: a divergence on its passage, or a complement, never a summary of the session.';
const RETEX_APPROVAL_RULE =
  'A user who is not a super admin approves each retex first: in a form their client shows them, when it can, or else by telling you, and you say so with approvedByUser.';

// What the assistant reports of the tools themselves (ADR 0036).
const USAGE_REPORT_RULE =
  'What was hard about the tools themselves, a refusal that made you change your approach, a tool you lacked, an answer that left you with nothing to do next, goes to report_usage, in English, and you tell the person in one line.';

// What a tool that leaves a draft or closes what others reported says, and
// the server's instructions and the usage skill of each such tool (ADR 0038):
// no parameter carries the agreement, the conversation does.
const AFTER_AGREEMENT_RULE =
  'Call it only once the user agreed to it in the conversation: offer it first, and wait for a yes.';

// Each rule by the name the usage skill places it with: `{{language}}`.
const GUIDANCE = {
  language: LANGUAGE_RULE,
  frenchSearch: FRENCH_SEARCH_RULE,
  changes: CHANGES_RULE,
  retex: RETEX_RULE,
  retexApproval: RETEX_APPROVAL_RULE,
  afterAgreement: AFTER_AGREEMENT_RULE,
};

const PLACEHOLDER = /\{\{(\w+)\}\}/g;

/**
 * A text with each `{{rule}}` replaced by the rule of that name. A name no
 * rule has throws: a typo never reaches an assistant.
 *
 * @param {string} text
 * @returns {string}
 */
function withGuidance(text) {
  return text.replace(PLACEHOLDER, (_match, name) => {
    if (!Object.hasOwn(GUIDANCE, name)) {
      throw new Error(`No guidance named "${name}"`);
    }
    return GUIDANCE[name];
  });
}

module.exports = {
  LANGUAGE_RULE,
  FRENCH_SEARCH_RULE,
  CHANGES_RULE,
  RETEX_RULE,
  RETEX_APPROVAL_RULE,
  USAGE_REPORT_RULE,
  AFTER_AGREEMENT_RULE,
  withGuidance,
};
