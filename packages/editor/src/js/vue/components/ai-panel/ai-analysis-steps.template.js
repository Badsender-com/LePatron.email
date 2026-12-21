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
    <p class="qc-notice__text">{{ t(labels.warning) }}</p>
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
      </li>
    </ul>

    <details v-if="result.unread && result.unread.length" class="ai-analysis__section" data-section="unread">
      <summary class="ai-analysis__section-title">{{ t(labels.unread, { count: result.unread.length }) }}</summary>
      <ul class="ai-analysis__list">
        <li v-for="(item, index) in result.unread" :key="index">
          <span class="ai-analysis__label">{{ item.content }}</span> {{ item.information }}
        </li>
      </ul>
    </details>
  </template>
</div>
`;
