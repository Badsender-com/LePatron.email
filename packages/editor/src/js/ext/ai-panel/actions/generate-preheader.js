'use strict';

const { orUndefined } = require('./text');

/**
 * Generate the preheader of the email (text generation, ADR 0016). Built on
 * the subject; without one, the panel urges to write the subject first and
 * still lets the user go on (ADR 0010). A template property: one step of the
 * editor's own undo.
 */
module.exports = {
  id: 'generate-preheader',
  family: 'proposals',
  feature: 'textGeneration',
  skill: 'redaction.pre-header',
  targets: ['email', 'preheader'],
  describe: (context) => ({
    // Without a preheader in the template the proposals are offered to copy.
    canApply: Boolean(context.hasPreheaderField),
    ...(!context.hasSubject && { suggestFirst: 'generate-subject' }),
  }),

  route: 'preheader',
  field: 'preheader',
  request: (editor) => ({
    // The subject on screen, or the one the user copied for their platform.
    subject: orUndefined(editor.knownSubject()),
    currentPreheader: orUndefined(editor.getPreheader()),
  }),
  // Proposals built on another subject are not this email's any more: once the
  // subject changes, the action starts afresh.
  builtOn: (editor) => editor.knownSubject() || '',
  canWrite: (editor) => editor.canApplyPreheader,
  read: (editor) => editor.getPreheader() || '',
  write: (editor, target, value) => {
    editor.startMultiple();
    try {
      editor.setPreheader(value);
    } finally {
      editor.stopMultiple();
    }
  },
  next: null,

  icon: 'lucide-align-left',
  labels: {
    name: 'ai-panel-action-preheader',
    description: 'ai-panel-preheader-desc',
    generate: 'ai-panel-generate-preheader',
    proposals: 'text-generation-preheaders-title',
    copyHint: 'text-generation-copy-hint-preheader',
    applied: 'text-generation-applied-preheader',
    current: 'ai-panel-current-preheader',
    // Said in its place while the field is empty (board a3).
    currentEmpty: 'ai-panel-current-preheader-empty',
    // Offered after the subject, as the next step.
    continueWith: 'ai-panel-next-preheader',
    // Urged to write the subject first.
    firstNoticeTitle: 'ai-panel-no-subject-title',
    firstNotice: 'ai-panel-no-subject',
    firstAnyway: 'ai-panel-preheader-anyway',
  },
};
