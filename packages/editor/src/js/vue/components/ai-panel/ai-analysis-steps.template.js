'use strict';

/**
 * Markup of the steps of an "analysis" action (the mailbox summary
 * simulation, ADR 0042): the warning that it is a simulation, then one card
 * per restitution. Its words come from the action's definition
 * (ext/ai-panel/actions).
 */
module.exports = `
<div class="ai-panel__steps ai-analysis">
  <div class="qc-notice ai-panel__notice ai-analysis__warning">
    <span class="lucide lucide-info" aria-hidden="true"></span>
    <p class="qc-notice__text">
      {{ t(labels.warning) }}
      <template v-if="result && result.verifiedOn">
        {{ t(labels.verifiedOn) }} <time :datetime="result.verifiedOn">{{ result.verifiedOn }}</time>
      </template>
    </p>
  </div>

  <div v-if="state.stale && !state.isLoading" class="qc-notice ai-panel__notice" role="status">
    <span class="lucide lucide-refresh-cw" aria-hidden="true"></span>
    <p class="qc-notice__text">{{ t(labels.changed) }}</p>
  </div>

  <p v-if="state.error" class="qc-notice qc-notice--error" role="alert">{{ t(state.error) }}</p>

  <p v-if="state.isLoading" class="ai-panel__status">
    <span class="qc-spinner" aria-hidden="true"></span>{{ t(labels.running) }}
  </p>

  <template v-else-if="result">
    <ul class="ai-analysis__cards" ref="result" tabindex="-1">
      <li v-for="simulation in result.simulations" :key="simulation.restitution"
          class="ai-analysis__card" :data-restitution="simulation.restitution">
        <p class="ai-analysis__name">{{ t(labels.restitutions[simulation.restitution]) }}</p>
        <p class="ai-analysis__summary">{{ simulation.text }}</p>
        <p class="ai-analysis__action">
          <template v-if="simulation.understoodAction">
            <span class="ai-analysis__label">{{ t(labels.understoodAction) }}</span>
            {{ simulation.understoodAction }}
          </template>
          <template v-else>{{ t(labels.noAction) }}</template>
        </p>
        <details class="ai-analysis__conditions">
          <summary>{{ t(labels.conditionsTitle) }}</summary>
          <p>{{ t(labels.conditions[simulation.restitution]) }}</p>
        </details>
      </li>
    </ul>

    <section class="ai-analysis__section" data-section="facts">
      <p class="ai-analysis__section-title">{{ t(labels.factsAtRisk) }}</p>
      <ul v-if="result.factsAtRisk && result.factsAtRisk.length" class="ai-analysis__cards">
        <li v-for="(item, index) in result.factsAtRisk" :key="index" class="ai-analysis__card" data-fact-at-risk>
          <p class="ai-analysis__name">{{ item.fact }}</p>
          <p class="ai-analysis__action">
            <span class="ai-analysis__label">{{ t(labels.risks[item.risk]) }}</span>
            · {{ item.mailboxes.map((mailbox) => t(labels.mailboxes[mailbox])).join(', ') }}
          </p>
          <p class="ai-analysis__summary">{{ item.reason }}</p>
          <p v-if="item.rules.length" class="ai-analysis__action">
            <span class="ai-analysis__label">{{ t(labels.fixedBy) }}</span>
            {{ item.rules.map((rule) => rule.title).join(' · ') }}
          </p>
        </li>
      </ul>
      <p v-else class="ai-panel__hint">{{ t(labels.noFactAtRisk) }}</p>
    </section>

    <details v-if="result.unread && result.unread.length" class="ai-analysis__section" data-section="unread">
      <summary class="ai-analysis__section-title">{{ t(labels.unread, { count: result.unread.length }) }}</summary>
      <ul class="ai-analysis__list">
        <li v-for="(item, index) in result.unread" :key="index">
          <span class="ai-analysis__label">{{ item.content }}</span> {{ item.information }}
        </li>
      </ul>
    </details>

    <details v-if="result.limits && result.limits.length" class="ai-analysis__section" data-section="limits">
      <summary class="ai-analysis__section-title">{{ t(labels.limits, { count: result.limits.length }) }}</summary>
      <ul class="ai-analysis__list">
        <li v-for="(limit, index) in result.limits" :key="index">{{ limit }}</li>
      </ul>
    </details>
  </template>
</div>
`;
