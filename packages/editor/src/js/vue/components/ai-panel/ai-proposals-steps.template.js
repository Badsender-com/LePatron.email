'use strict';

/**
 * Markup of the steps of a "proposals" action (text generation): the
 * instruction, the proposals, pick, apply, then a confirmation that keeps an
 * undo. Its words come from the action's definition (ext/ai-panel/actions).
 */

// The facts of a proposal, on one caption line, read with its radio or its
// text. Spans, not a list: the card is a label, which holds phrasing content.
const facts = `
              <span class="ai-panel__facts">
                <span class="ai-panel__fact">{{ t('text-generation-length', { count: proposal.facts.length }) }}</span>
                <span v-if="proposal.facts.truncatedOnMobile" class="ai-panel__fact">{{ t('text-generation-mobile', { preview: proposal.facts.mobilePreview }) }}</span>
                <span v-if="proposal.facts.tooLong" class="ai-panel__fact">{{ t('text-generation-too-long') }}</span>
                <span v-else-if="proposal.facts.long" class="ai-panel__fact">{{ t('text-generation-long') }}</span>
              </span>`;

// The name of a proposal and its angle, as a pill (RadioCard of the design
// system).
const head = (textAttrs, headAttrs = '') => `
              <span ${headAttrs} class="ai-panel__head">
                <span ${textAttrs} class="ai-panel__text">{{ proposal.text }}</span>
                <span class="ai-panel__angle">{{ proposal.angle }}</span>
              </span>`;

module.exports = `
<div class="ai-panel__steps">
  <div v-if="state.error" class="qc-status qc-status--blocking ai-panel__status-card" role="alert">
    <span class="lucide lucide-alert-circle qc-status__icon" aria-hidden="true"></span>
    <div class="qc-status__body"><p class="qc-status__text">{{ t(state.error) }}</p></div>
  </div>

  <div v-if="urgesFirst" class="qc-status qc-status--info ai-panel__status-card">
    <span class="lucide lucide-info qc-status__icon" aria-hidden="true"></span>
    <div class="qc-status__body">
      <p class="qc-status__title">{{ t(labels.firstNoticeTitle) }}</p>
      <p class="qc-status__text">{{ t(labels.firstNotice) }}</p>
      <p class="qc-status__text ai-panel__ways">
        <button type="button" class="qc-link-button" @click="$emit('open-action', action.suggestFirst)">{{ t(labelsOf(action.suggestFirst).first) }}</button>
        <button type="button" class="qc-link-button" @click="goOn">{{ t(labels.firstAnyway) }}</button>
      </p>
    </div>
  </div>

  <template v-else-if="state.applied">
    <div ref="applied" tabindex="-1" class="qc-status qc-status--ready ai-panel__status-card ai-panel__applied">
      <span class="lucide lucide-check-circle qc-status__icon" aria-hidden="true"></span>
      <div class="qc-status__body">
        <p class="qc-status__title">{{ t('text-generation-applied') }}</p>
        <p class="qc-status__text">{{ t(labels.applied) }} <strong>{{ appliedText }}</strong></p>
      </div>
    </div>
    <div v-if="undoRefused" class="qc-status qc-status--blocking ai-panel__status-card" role="alert">
    <span class="lucide lucide-alert-circle qc-status__icon" aria-hidden="true"></span>
    <div class="qc-status__body"><p class="qc-status__text">{{ t('ai-panel-undo-changed') }}</p></div>
  </div>
  </template>

  <template v-else>
    <!-- What the field holds now (board a3), or that it is empty. -->
    <div v-if="labels.current && (current || labels.currentEmpty)" class="ai-panel__current-card">
      <p class="ai-panel__label">{{ t(labels.current) }}</p>
      <p v-if="current" class="ai-panel__current">{{ current }}</p>
      <p v-else class="ai-panel__current ai-panel__current--empty">{{ t(labels.currentEmpty) }}</p>
    </div>

    <!-- « Proposer », « Proposer d'autres », « Appliquer », « Annuler » and
         what comes next are the panel's foot (footerButtons). -->
    <p v-if="!state.proposals.length && state.nothingNew" class="ai-panel__hint">{{ t(nothingNewKey) }}</p>

    <template v-if="state.proposals.length">
      <div v-if="state.nothingNew" class="qc-status qc-status--info ai-panel__status-card ai-panel__nothing-new">
    <span class="lucide lucide-info qc-status__icon" aria-hidden="true"></span>
    <div class="qc-status__body"><p class="qc-status__text">{{ t(nothingNewKey) }}</p></div>
  </div>
      <p id="ai-panel-proposals" ref="proposals" tabindex="-1" class="ai-panel__legend">{{ t(labels.proposals) }}</p>
      <div v-if="!canApply" class="qc-status qc-status--info ai-panel__status-card">
    <span class="lucide lucide-info qc-status__icon" aria-hidden="true"></span>
    <div class="qc-status__body"><p class="qc-status__text">{{ t(labels.copyHint) }}</p></div>
  </div>
      <p v-if="state.dropped" class="ai-panel__hint">{{ t('text-generation-dropped', { count: state.dropped }) }}</p>
      <p v-if="state.repeated" class="ai-panel__hint">{{ t('text-generation-repeated', { count: state.repeated }) }}</p>

      <!-- The RadioCard of the design system: the whole card is the label, to
           click on. Its name is the proposal and its angle, its facts describe
           it: the label alone would read the facts twice. -->
      <div v-if="canApply" class="ai-panel__proposals" role="radiogroup" aria-labelledby="ai-panel-proposals">
        <label v-for="(proposal, index) in state.proposals" :key="proposal.text"
               class="ai-panel__proposal ai-panel__proposal--choice"
               :class="{ 'ai-panel__proposal--picked': state.selectedIndex === index }">
          <input type="radio" name="ai-panel-proposal" :value="index"
                 :ref="state.selectedIndex === index ? 'picked' : undefined"
                 :checked="state.selectedIndex === index" :aria-labelledby="'ai-panel-name-' + index"
                 :aria-describedby="'ai-panel-meta-' + index" @change="session.select(index)" />
          <span class="ai-panel__card">${head('', `:id="'ai-panel-name-' + index"`)}
            <span :id="'ai-panel-meta-' + index" class="ai-panel__meta">${facts}
            </span>
          </span>
        </label>
      </div>

      <!-- No field to apply to: the same card, with « Copier » instead of a
           radio. -->
      <ul v-else class="ai-panel__proposals">
        <li v-for="(proposal, index) in state.proposals" :key="proposal.text" class="ai-panel__proposal"
            :class="{ 'ai-panel__proposal--picked': state.copiedIndex === index }">
          <span class="ai-panel__card">${head(`:id="'ai-panel-text-' + index"`)}
            <span class="ai-panel__meta">${facts}
            </span>
            <button type="button" class="qc-button qc-button--outline qc-button--sm ai-panel__copy"
                    :aria-describedby="'ai-panel-text-' + index" @click="copy(index)">
              {{ state.copiedIndex === index ? t('text-generation-copied') : t('text-generation-copy') }}
            </button>
          </span>
        </li>
      </ul>

      <div v-if="copyError" class="qc-status qc-status--blocking ai-panel__status-card" role="alert">
    <span class="lucide lucide-alert-circle qc-status__icon" aria-hidden="true"></span>
    <div class="qc-status__body"><p class="qc-status__text">{{ t('text-generation-error-copy') }}</p></div>
  </div>
    </template>

    <p v-if="state.isLoading" class="ai-panel__status">
      <span class="qc-spinner" aria-hidden="true"></span>{{ t('ai-panel-loading') }}
    </p>

    <!-- The instruction, written where a comment is: at the panel's foot,
         on its ground, above the button that sends it. -->
    <div class="ai-panel__compose" :class="{ 'ai-panel__compose--roomy': !state.proposals.length }">
      <label for="ai-panel-brief" class="qc-sr-only">{{ t('text-generation-brief-label') }}</label>
      <textarea id="ai-panel-brief" ref="brief" class="ai-panel__brief" v-model="brief" rows="6" maxlength="2000"
                :placeholder="t('text-generation-brief-placeholder')"></textarea>
    </div>
  </template>
</div>
`;
