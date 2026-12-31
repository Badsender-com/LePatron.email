'use strict';

/**
 * LePatron Skills IA — the skills and expertise filters of text generation
 * (subject and preheader in the editor, ADR 0016; spelling correction, ADR
 * 0011; the mailbox summary simulation, ADR 0042; rephrasing, ADR 0043). Read by
 * scripts/check-skill-usage.js and by the activation-impact alert.
 */
module.exports = {
  featureType: 'text_generation',
  description:
    'Subject and preheader proposals, spelling corrections, the mailbox summary simulation and rephrasing, in the editor',
  usedSkills: [
    { skillId: 'redaction.objet' },
    { skillId: 'redaction.pre-header' },
    { skillId: 'redaction.correction' },
    { skillId: 'qc.simulation-resume' },
    { skillId: 'redaction.reformulation' },
  ],
  usedExpertise: [],
  expertiseFilters: [
    { scope: ['subject'], categories: ['redaction', 'deliverability'] },
    { scope: ['preheader'], categories: ['redaction', 'deliverability'] },
    // None written today: a house rule (a brand never to correct) can be
    // added in the admin, without code. The transversal writing principles
    // are left out: they would push the skill towards rewriting.
    {
      scope: ['correction'],
      categories: ['redaction'],
      excludeTransversal: true,
    },
    // How the mailboxes read an email, and how to write for their summaries
    // (ADR 0042). The transversal writing principles are left out: the
    // simulation reads the email as it is, it does not review its writing.
    {
      scope: ['resume-messagerie'],
      categories: ['qc', 'redaction'],
      excludeTransversal: true,
    },
    // What each orientation asks for, and the transversal writing principles
    // that also name this scope: not every one of the category, the prompt
    // would grow with each new one (ADR 0043).
    {
      scope: ['reformulation'],
      categories: ['redaction'],
      transversalNamingScope: true,
    },
  ],
};
