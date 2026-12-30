'use strict';

/**
 * LePatron Skills IA — the skills and expertise filters of text generation
 * (subject and preheader in the editor, ADR 0016; spelling correction, ADR
 * 0011; the mailbox summary simulation, ADR 0042). Read by scripts/check-skill-usage.js and by the activation-impact
 * alert.
 */
module.exports = {
  featureType: 'text_generation',
  description:
    'Subject and preheader proposals, spelling corrections and the mailbox summary simulation, in the editor',
  usedSkills: [
    { skillId: 'redaction.objet' },
    { skillId: 'redaction.pre-header' },
    { skillId: 'redaction.correction' },
    { skillId: 'qc.simulation-resume' },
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
  ],
};
