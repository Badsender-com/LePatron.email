'use strict';

/**
 * Say a text another way (ADR 0043), an action of text generation: clearer,
 * shorter, warmer, or by the user's own instruction. Not for the subject and
 * the preheader, which have their own actions, nor for the whole email.
 */
module.exports = {
  id: 'rephrase-text',
  family: 'rephrasing',
  feature: 'textGeneration',
  skill: 'redaction.reformulation',
  targets: ['blockField'],
  describe: () => ({ canApply: true }),

  route: 'rephrasings',

  icon: 'lucide-pen-line',
  labels: {
    name: 'ai-panel-action-rephrase',
    entry: 'ai-field-rephrase-label',
    byKind: {
      blockField: 'ai-panel-rephrase-field',
    },
    describeByKind: {
      blockField: 'ai-panel-rephrase-field-desc',
    },
  },
};
