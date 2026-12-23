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
  <p v-if="state.error" class="qc-notice qc-notice--error" role="alert">{{ t(state.error) }}</p>

  <div v-if="urgesFirst" class="qc-notice ai-panel__notice">
    <span class="lucide lucide-info" aria-hidden="true"></span>
    <p class="qc-notice__text">{{ t(labels.firstNotice) }}</p>
    <div class="ai-panel__buttons">
      <button type="button" class="qc-button qc-button--cta qc-button--sm" @click="$emit('open-action', action.suggestFirst)">
        {{ t(labelsOf(action.suggestFirst).first) }}
      </button>
      <button type="button" class="qc-link-button ai-panel__discreet" @click="goOn">
        {{ t(labels.firstAnyway) }}
      </button>
    </div>
  </div>

  <template v-else-if="state.applied">
    <div ref="applied" tabindex="-1" class="qc-notice ai-panel__applied">
      <p class="qc-notice__text">
        {{ t('text-generation-applied') }}<br>
        {{ t(labels.applied) }} <strong>{{ appliedText }}</strong>
      </p>
    </div>
    <p v-if="undoRefused" class="qc-notice qc-notice--error" role="alert">{{ t('ai-panel-undo-changed') }}</p>
  </template>

  <template v-else>
    <!-- What the field holds now (board a3), or that it is empty. -->
    <template v-if="labels.current && (current || labels.currentEmpty)">
      <p class="ai-panel__label">{{ t(labels.current) }}</p>
      <p v-if="current" class="ai-panel__current">{{ current }}</p>
      <p v-else class="ai-panel__current ai-panel__current--empty">{{ t(labels.currentEmpty) }}</p>
    </template>
    <!-- « Proposer », « Proposer d'autres », « Appliquer », « Annuler » and
         what comes next are the panel's foot (footerButtons). -->
    <p v-if="!state.proposals.length && state.nothingNew" class="ai-panel__hint">{{ t(nothingNewKey) }}</p>

    <template v-if="state.proposals.length">
      <div v-if="state.nothingNew" class="qc-notice ai-panel__notice ai-panel__nothing-new">
        <span class="lucide lucide-info" aria-hidden="true"></span>
        <p class="qc-notice__text">{{ t(nothingNewKey) }}</p>
      </div>
      <p id="ai-panel-proposals" ref="proposals" tabindex="-1" class="ai-panel__legend">{{ t(labels.proposals) }}</p>
      <p v-if="!canApply" class="ai-panel__hint">{{ t(labels.copyHint) }}</p>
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

      <p v-if="copyError" class="qc-notice qc-notice--error" role="alert">{{ t('text-generation-error-copy') }}</p>
    </template>

    <p v-if="state.isLoading" class="ai-panel__status">
      <span class="qc-spinner" aria-hidden="true"></span>{{ t('ai-panel-loading') }}
    </p>

    <!-- The instruction, written where a comment is: at the panel's foot,
         on its ground, above the button that sends it. -->
    <div class="ai-panel__compose">
      <label for="ai-panel-brief" class="qc-sr-only">{{ t('text-generation-brief-label') }}</label>
      <textarea id="ai-panel-brief" ref="brief" class="ai-panel__brief" v-model="brief" rows="6" maxlength="2000"
                :placeholder="t('text-generation-brief-placeholder')"></textarea>
    </div>
  </template>
</div>
`;
