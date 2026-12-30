'use strict';

/**
 * Simulate the mailbox summaries of the email (ADR 0042), an action of text
 * generation. Its steps are those of the "analysis" family: run, read, run
 * again; nothing is written into the email, nothing is stored. Offered on the
 * whole email alone: a mailbox summarizes the whole email.
 */
module.exports = {
  id: 'simulate-mailbox-summary',
  family: 'analysis',
  feature: 'textGeneration',
  skill: 'qc.simulation-resume',
  targets: ['email'],
  describe: () => ({}),

  route: 'mailbox-summary',

  icon: 'lucide-inbox',
  labels: {
    name: 'ai-panel-action-mailbox-summary',
    description: 'ai-panel-mailbox-summary-desc',
    run: 'mailbox-summary-run',
    // The words every AI action shares in the panel's foot.
    runAgain: 'ai-panel-correction-restart',
    finish: 'ai-panel-done',
    running: 'mailbox-summary-running',
    // The email has no text to simulate from.
    empty: 'mailbox-summary-empty-email',
    // Said to screen readers once the result is shown.
    done: 'mailbox-summary-done',
    // Above the result, from the start: a simulation, not what a mailbox does.
    warning: 'mailbox-summary-warning',
    // A summary that lets the reader understand no action.
    noAction: 'mailbox-summary-no-action',
    understoodAction: 'mailbox-summary-understood-action',
    // What the mailboxes do not read, folded under the cards.
    unread: 'mailbox-summary-unread',
    // The facts of the offer a summary may lose or distort.
    factsAtRisk: 'mailbox-summary-facts-at-risk',
    // Above the summaries: how many facts risk being lost, and a link to them.
    atRiskCount: 'mailbox-summary-at-risk-count',
    atRiskCountOne: 'mailbox-summary-at-risk-count-one',
    seeAdvice: 'mailbox-summary-see-advice',
    // The title of the summary drawn in its mailbox's shape.
    summary: 'mailbox-summary-summary',
    copilot: 'mailbox-summary-copilot',
    // Which summary keeps each key fact, said in words beside the icons.
    keyFacts: 'mailbox-summary-key-facts',
    keyFact: 'mailbox-summary-key-fact',
    kept: 'mailbox-summary-kept',
    lost: 'mailbox-summary-lost',
    restitutionsShort: {
      'apple-mail-list': 'mailbox-summary-short-apple-mail-list',
      'apple-mail-open': 'mailbox-summary-short-apple-mail-open',
      gmail: 'mailbox-summary-gmail',
      outlook: 'mailbox-summary-outlook',
    },
    noFactAtRisk: 'mailbox-summary-no-fact-at-risk',
    risks: {
      'not-read': 'mailbox-summary-risk-not-read',
      'left-out': 'mailbox-summary-risk-left-out',
      ambiguous: 'mailbox-summary-risk-ambiguous',
    },
    mailboxes: {
      'apple-mail': 'mailbox-summary-mailbox-apple-mail',
      gmail: 'mailbox-summary-gmail',
      outlook: 'mailbox-summary-outlook',
    },
    fixedBy: 'mailbox-summary-fixed-by',
    // When each mailbox shows its summary: fixed words, never the model's.
    conditionsTitle: 'mailbox-summary-conditions',
    conditions: {
      'apple-mail-list': 'mailbox-summary-conditions-apple-mail-list',
      'apple-mail-open': 'mailbox-summary-conditions-apple-mail-open',
      gmail: 'mailbox-summary-conditions-gmail',
      outlook: 'mailbox-summary-conditions-outlook',
    },
    verifiedOn: 'mailbox-summary-verified-on',
    limits: 'mailbox-summary-limits',
    // The email changed since the simulation.
    changed: 'mailbox-summary-changed',
    // The email is longer than what a request holds: its beginning was read.
    cut: 'mailbox-summary-cut',
    // The regional format of the verification date, as the gallery's dates.
    dateLocale: 'gallery-date-locale',
    restitutions: {
      'apple-mail-list': 'mailbox-summary-apple-mail-list',
      'apple-mail-open': 'mailbox-summary-apple-mail-open',
      gmail: 'mailbox-summary-gmail',
      outlook: 'mailbox-summary-outlook',
    },
  },
};
