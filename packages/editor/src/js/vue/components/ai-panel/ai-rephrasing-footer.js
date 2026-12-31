'use strict';

/**
 * The main buttons of the rephrasing (ADR 0043), drawn in the foot of the AI
 * panel: those of the step on screen.
 *
 * @param {Object} view the steps (ai-rephrasing-steps.js)
 * @returns {Array<{ id: string, label: string, icon?: string, primary?: boolean, disabled?: boolean }>}
 */
function footerButtons(view) {
  const { isLoading, versions } = view.state;
  if (view.step === 'applied') {
    return [
      { id: 'undo', label: view.t('ai-panel-undo') },
      { id: 'done', label: view.t('ai-panel-done'), primary: true },
    ];
  }
  if (view.step === 'versions') {
    return [
      {
        id: 'more',
        label: view.t(
          view.isBlock ? 'ai-panel-correction-restart' : 'text-generation-more'
        ),
        icon: 'lucide-refresh-cw',
        disabled: isLoading,
      },
      view.canDuplicate && {
        id: 'duplicate',
        label: view.t('ai-rephrase-duplicate'),
        disabled: isLoading || !view.canApply,
      },
      {
        id: 'replace',
        label: view.t('ai-rephrase-replace'),
        primary: true,
        disabled: isLoading || !view.canApply,
      },
    ].filter(Boolean);
  }
  if (view.step === 'questions') {
    return [
      {
        id: 'skip',
        label: view.t('ai-rephrase-skip-questions'),
        disabled: isLoading,
      },
      {
        id: 'answer',
        label: view.t('ai-rephrase-answer'),
        primary: true,
        disabled: isLoading || !view.answers.some((text) => text.trim()),
      },
    ];
  }
  return [
    versions.length && {
      id: 'review',
      label: view.t('ai-rephrase-back-to-versions'),
    },
    {
      id: 'generate',
      label: view.t('ai-rephrase-generate'),
      primary: true,
      disabled: !view.canAsk,
    },
  ].filter(Boolean);
}

module.exports = { footerButtons };
