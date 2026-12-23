'use strict';

/**
 * Markup of the steps of a "corrections" action (ADR 0011): the analysis, then
 * the corrections to accept or ignore, « Tout accepter » in the panel's foot.
 * Nothing is written before « Accepter »; the editor's undo takes an accepted
 * correction back. A correction answered takes one line. On the whole email,
 * the corrections show block by block as they come, each as a card with the
 * actions of a comment's, « Aller au bloc » among them. A rewrite says so, and
 * is left out of « Tout accepter ». Once everything is answered, a summary.
 */

// One correction: its field, the change, the reason, and what the user did.
const correction = `
        <li v-for="correction in group.corrections" :key="correction.id" class="ai-panel__correction"
            :class="['ai-panel__correction--' + correction.status, { 'ai-panel__correction--answered': !isOpen(correction) }]">
          <p v-if="isOpen(correction) && state.target.kind !== 'blockField' && ROLE_LABELS[correction.role]" class="ai-panel__field-label">
            {{ t(ROLE_LABELS[correction.role]) }}
          </p>
          <p v-if="correction.rewrite && isOpen(correction)" :id="'ai-rewrite-' + correction.id" class="ai-panel__rewrite"
             :title="t('ai-panel-correction-rewrite-hint')">
            <span class="ai-panel__rewrite-badge">{{ t('ai-panel-correction-rewrite') }}</span>
            <span class="qc-sr-only">{{ t('ai-panel-correction-rewrite-hint') }}</span>
          </p>
          <p :id="'ai-correction-' + correction.id" class="ai-panel__change">
            <span class="qc-sr-only">{{ t('ai-panel-correction-before') }}</span>
            <del class="ai-panel__before">{{ correction.before }}</del>
            <span class="qc-sr-only">{{ t('ai-panel-correction-after') }}</span>
            <ins class="ai-panel__after">{{ correction.after }}</ins>
          </p>
          <p v-if="isOpen(correction)" class="ai-panel__hint">{{ correction.reason }}</p>
          <!-- Every answer is a badge, as a comment's; the card keeps its
               layout and its actions row. -->
          <p v-if="correction.status !== 'pending'" class="ai-panel__status-label">
            <span class="ai-panel__status-badge" :class="'ai-panel__status-badge--' + correction.status">
              <span class="lucide" :class="STATUS_ICONS[correction.status]" aria-hidden="true"></span>{{ t(STATUS_LABELS[correction.status]) }}
            </span>
            <span v-if="correction.undoRefused" class="ai-panel__undo-refused">{{ t('ai-panel-correction-undo-stale') }}</span>
          </p>
          <!-- The actions of a card, as a comment's: icons, then the way to
               the block. -->
          <div v-if="isOpen(correction) || correction.status === 'accepted' || canGoTo(group)" class="ai-panel__card-actions">
            <template v-if="isOpen(correction)">
              <button :ref="'accept-' + correction.id" type="button" class="qc-icon-button qc-icon-button--success"
                      :aria-label="t('ai-panel-accept')" :title="t('ai-panel-accept')"
                      :aria-describedby="'ai-correction-' + correction.id + (correction.rewrite ? ' ai-rewrite-' + correction.id : '')"
                      @click="accept(correction)">
                <span class="lucide lucide-check" aria-hidden="true"></span>
              </button>
              <button type="button" class="qc-icon-button"
                      :aria-label="t('ai-panel-ignore')" :title="t('ai-panel-ignore')"
                      :aria-describedby="'ai-correction-' + correction.id" @click="ignore(correction)">
                <span class="lucide lucide-ban" aria-hidden="true"></span>
              </button>
            </template>
            <button v-if="correction.status === 'accepted'" :ref="'undo-' + correction.id" type="button" class="qc-icon-button ai-panel__undo"
                    :aria-label="t('ai-panel-correction-undo')" :title="t('ai-panel-correction-undo')"
                    :aria-describedby="'ai-correction-' + correction.id" @click="undoCorrection(correction)">
              <span class="lucide lucide-undo-2" aria-hidden="true"></span>
            </button>
            <button v-if="canGoTo(group)" type="button" class="qc-link-button qc-link-button--go ai-panel__go"
                    :aria-describedby="group.id" @click="goToBlock(group.blockId)">
              {{ t('ai-panel-go-to-block') }}<span class="lucide lucide-arrow-right" aria-hidden="true"></span>
            </button>
          </div>
        </li>`;

module.exports = `
<div class="ai-panel__steps" @keydown="onKeydown">
  <div v-if="state.error" ref="summary" tabindex="-1" class="qc-status qc-status--blocking ai-panel__status-card" role="alert">
    <span class="lucide lucide-alert-circle qc-status__icon" aria-hidden="true"></span>
    <div class="qc-status__body"><p class="qc-status__text">{{ t(state.error) }}</p></div>
  </div>

  <!-- The analysis under way (board a4), a pause on the rate limit
       included; « Arrêter l'analyse » is the foot. The bar says the block
       under way, as its line does. A pause counts down in place of the
       line (« pause sur quota »). -->
  <div v-if="state.isLoading" ref="status" tabindex="-1" role="group" class="ai-panel__progress" aria-labelledby="ai-panel-progress">
    <p id="ai-panel-progress" class="ai-panel__progress-line">
      <span v-if="state.pausedFor" class="lucide lucide-pause ai-panel__progress-paused" aria-hidden="true"></span>
      <span v-else class="qc-spinner" aria-hidden="true"></span>
      <span v-if="state.pausedFor">{{ t('ai-panel-correction-paused', { seconds: pauseSeconds }) }}</span>
      <span v-else-if="state.progress">{{ progressLabel }}</span>
      <span v-else>{{ t('ai-panel-correcting') }}</span>
      <span v-if="state.corrections.length" class="ai-panel__progress-count">{{ countLabel }}</span>
    </p>
    <progress v-if="state.progress" class="ai-panel__progress-bar" :max="state.progress.total" :value="state.progress.done"
              :aria-label="t('ai-panel-correcting')" :aria-valuetext="progressLabel"></progress>
  </div>

  <!-- The summary says a stopped analysis itself. -->
  <div v-if="!state.isLoading && stoppedLabel && !summary" ref="summary" tabindex="-1" class="qc-status qc-status--info ai-panel__status-card">
    <span class="lucide lucide-info qc-status__icon" aria-hidden="true"></span>
    <div class="qc-status__body"><p class="qc-status__text">{{ stoppedLabel }}</p></div>
  </div>

  <div v-if="emptyOutcome" ref="summary" tabindex="-1" class="qc-status ai-panel__status-card ai-panel__applied"
       :class="emptyOutcome === 'ai-panel-no-correction' ? 'qc-status--ready' : 'qc-status--info'">
    <span class="lucide qc-status__icon" :class="emptyOutcome === 'ai-panel-no-correction' ? 'lucide-check-circle' : 'lucide-info'" aria-hidden="true"></span>
    <div class="qc-status__body"><p class="qc-status__text">{{ t(emptyOutcome) }}</p></div>
  </div>

  <!-- Fields left unchecked are said, summary or not; what the summary
       counts as not read is said here only without it. -->
  <template v-if="state.done || state.corrections.length">
    <div v-if="state.unchecked" class="qc-status qc-status--blocking ai-panel__status-card">
    <span class="lucide lucide-alert-circle qc-status__icon" aria-hidden="true"></span>
    <div class="qc-status__body"><p class="qc-status__text">{{ tCount('ai-panel-unchecked', state.unchecked) }}</p></div>
  </div>
    <template v-if="!summary">
      <div v-if="state.failedBlocks.length" class="qc-status qc-status--blocking ai-panel__status-card" role="alert">
    <span class="lucide lucide-alert-circle qc-status__icon" aria-hidden="true"></span>
    <div class="qc-status__body"><p class="qc-status__text">{{ t('ai-panel-blocks-failed', { blocks: failedLabels }) }}</p></div>
  </div>
      <!-- What was not handled, said once, in one card. -->
      <div v-if="(state.leftOut && state.leftOut.sample) || state.tooLong || state.dropped" class="qc-status qc-status--info ai-panel__status-card ai-panel__left-out">
        <span class="lucide lucide-info qc-status__icon" aria-hidden="true"></span>
        <div class="qc-status__body">
          <p class="qc-status__title">{{ t('ai-panel-left-aside') }}</p>
          <p v-if="state.leftOut && state.leftOut.sample" class="qc-status__text">{{ tCount('ai-panel-left-out-sample', state.leftOut.sample) }}</p>
          <p v-if="state.tooLong" class="qc-status__text">{{ tCount('ai-panel-left-out-too-long', state.tooLong) }}</p>
          <p v-if="state.dropped" class="qc-status__text">{{ tCount('ai-panel-corrections-dropped', state.dropped) }}</p>
        </div>
      </div>
    </template>
  </template>

  <!-- Everything answered (board a5): what became of the corrections, and
       what was not read. « Revoir les corrections » shows the list again. -->
  <template v-if="summary">
    <div ref="summary" tabindex="-1" class="qc-status ai-panel__status-card ai-panel__finished" :class="state.stopped ? 'qc-status--info' : 'qc-status--ready'">
      <span class="lucide qc-status__icon" :class="state.stopped ? 'lucide-info' : 'lucide-check-circle'" aria-hidden="true"></span>
      <div class="qc-status__body">
        <p class="qc-status__title">{{ t(state.stopped ? 'ai-panel-analysis-stopped' : 'ai-panel-analysis-done') }}</p>
        <p class="qc-status__text">{{ readSummary }}</p>
      </div>
    </div>
    <div v-if="tally.done.length" class="ai-panel__tally-card">
      <h3 class="ai-panel__section">{{ t('ai-panel-tally-corrections') }}</h3>
      <dl class="ai-panel__tally">
        <div v-for="[key, count] in tally.done" :key="key">
          <span class="lucide" :class="tallyIcon(key)" aria-hidden="true"></span>
          <dt>{{ tCount(key, count) }}</dt>
          <dd>{{ count }}</dd>
        </div>
      </dl>
    </div>
    <template v-if="tally.unread.length">
      <div class="qc-status qc-status--info ai-panel__status-card">
        <span class="lucide lucide-info qc-status__icon" aria-hidden="true"></span>
        <div class="qc-status__body">
          <p class="qc-status__title">{{ t('ai-panel-left-aside') }}</p>
          <dl class="ai-panel__tally ai-panel__tally--plain">
            <div v-for="[key, count] in tally.unread" :key="key">
              <dt>{{ tCount(key, count) }}</dt>
              <dd>{{ count }}</dd>
            </div>
          </dl>
        </div>
      </div>
      <div v-if="state.failedBlocks.length" class="qc-status qc-status--blocking ai-panel__status-card">
    <span class="lucide lucide-alert-circle qc-status__icon" aria-hidden="true"></span>
    <div class="qc-status__body"><p class="qc-status__text">{{ t('ai-panel-blocks-failed', { blocks: failedLabels }) }}</p></div>
  </div>
    </template>
    <p v-if="hasAccepted" class="ai-panel__note">{{ t('ai-panel-correction-undo-hint', { keys: undoKeys }) }}</p>
  </template>

  <template v-else-if="state.corrections.length">
    <p v-if="!state.isLoading" id="ai-panel-corrections" ref="summary" tabindex="-1" class="ai-panel__intro">{{ countLabel }}</p>

    <section v-for="group in groups" :key="group.blockId || 'one'" class="ai-panel__group">
      <h3 v-if="group.label" :id="group.id" class="ai-panel__section">{{ group.label }}</h3>
      <ul class="ai-panel__corrections" :aria-labelledby="group.label ? group.id : state.isLoading ? null : 'ai-panel-corrections'">${correction}
      </ul>
    </section>

    <p v-if="hasRewrites" class="ai-panel__hint">{{ t('ai-panel-rewrites-one-by-one') }}</p>
    <p v-if="hasAccepted" class="ai-panel__hint">{{ t('ai-panel-correction-undo-hint', { keys: undoKeys }) }}</p>
  </template>
</div>
`;
