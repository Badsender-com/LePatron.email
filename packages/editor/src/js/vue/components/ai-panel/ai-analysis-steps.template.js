'use strict';

/**
 * Markup of the steps of an "analysis" action (the mailbox summary
 * simulation, ADR 0042): the warning that it is a simulation, the count of
 * the facts at risk, then one card per restitution drawn the way its mailbox
 * shows it, the key facts each summary keeps, one advice per fact at risk.
 * Its words come from the action's definition (ext/ai-panel/actions).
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
    <a v-if="atRiskCount" href="#ai-analysis-facts" class="ai-analysis__alert" data-at-risk-count @click.prevent="goToFacts">
      <span class="lucide lucide-triangle-alert" aria-hidden="true"></span>
      <span class="ai-analysis__alert-text">{{ t(atRiskCount === 1 ? labels.atRiskCountOne : labels.atRiskCount, { count: atRiskCount }) }}</span>
      <span class="ai-analysis__alert-link">{{ t(labels.seeAdvice) }}</span>
    </a>

    <ul class="ai-analysis__cards" ref="result" tabindex="-1">
      <li v-for="simulation in result.simulations" :key="simulation.restitution"
          class="ai-analysis__card" :data-restitution="simulation.restitution">
        <div class="ai-analysis__head">
          <span class="lucide" :class="iconOf(simulation.restitution)" aria-hidden="true"></span>
          <p class="ai-analysis__name">{{ t(labels.restitutions[simulation.restitution]) }}</p>
        </div>

        <div class="ai-analysis__body">
          <div v-if="simulation.restitution === 'apple-mail-list'" class="ai-analysis__inbox-line" data-shape="inbox-line">
            <span class="ai-analysis__dot" aria-hidden="true"></span>
            <div class="ai-analysis__inbox-text">
              <p v-if="state.subject" class="ai-analysis__subject">{{ state.subject }}</p>
              <p class="ai-analysis__lead">
                <span class="lucide lucide-sparkles ai-analysis__ai" aria-hidden="true"></span>{{ simulation.lead }}
              </p>
            </div>
          </div>

          <div v-else-if="simulation.restitution === 'apple-mail-open'" class="ai-analysis__bubble" data-shape="on-open">
            <p class="ai-analysis__shape-title">
              <span class="lucide lucide-sparkles" aria-hidden="true"></span>{{ t(labels.summary) }}
            </p>
            <p class="ai-analysis__lead">{{ simulation.lead }}</p>
          </div>

          <div v-else-if="simulation.restitution === 'gmail'" class="ai-analysis__summary-card" data-shape="summary-card">
            <p class="ai-analysis__shape-title">
              <span class="lucide lucide-sparkles" aria-hidden="true"></span>{{ t(labels.summary) }}
            </p>
            <ul class="ai-analysis__points">
              <li v-for="(point, index) in simulation.points" :key="index">{{ point }}</li>
            </ul>
          </div>

          <div v-else class="ai-analysis__copilot" data-shape="copilot">
            <p class="ai-analysis__shape-title">
              <span class="lucide lucide-sparkles" aria-hidden="true"></span>{{ t(labels.copilot) }}
            </p>
            <p class="ai-analysis__lead">{{ simulation.lead }}</p>
            <ul v-if="simulation.points && simulation.points.length" class="ai-analysis__points">
              <li v-for="(point, index) in simulation.points" :key="index">{{ point }}</li>
            </ul>
          </div>
        </div>

        <div class="ai-analysis__foot">
          <span v-if="simulation.understoodAction" class="ai-analysis__chip ai-analysis__chip--understood">
            {{ t(labels.understoodAction) }} {{ simulation.understoodAction }}
          </span>
          <span v-else class="ai-analysis__chip ai-analysis__chip--none">{{ t(labels.noAction) }}</span>
          <details class="ai-analysis__conditions">
            <summary>{{ t(labels.conditionsTitle) }}</summary>
            <p>{{ t(labels.conditions[simulation.restitution]) }}</p>
          </details>
        </div>
      </li>
    </ul>

    <section v-if="result.keyFacts && result.keyFacts.length" class="ai-analysis__section"
             data-section="key-facts" aria-labelledby="ai-analysis-key-facts">
      <h3 id="ai-analysis-key-facts" class="ai-analysis__section-title">{{ t(labels.keyFacts) }}</h3>
      <table class="ai-analysis__table">
        <thead>
          <tr>
            <th scope="col">{{ t(labels.keyFact) }}</th>
            <th v-for="restitution in restitutions" :key="restitution" scope="col">{{ t(labels.restitutionsShort[restitution]) }}</th>
          </tr>
        </thead>
        <tbody>
          <tr v-for="(keyFact, index) in result.keyFacts" :key="index">
            <th scope="row">{{ keyFact.fact }}</th>
            <td v-for="restitution in restitutions" :key="restitution">
              <span class="lucide" :class="isKept(keyFact, restitution) ? 'lucide-check ai-analysis__kept' : 'lucide-x ai-analysis__lost'" aria-hidden="true"></span>
              <span class="qc-sr-only">{{ t(isKept(keyFact, restitution) ? labels.kept : labels.lost) }}</span>
            </td>
          </tr>
        </tbody>
      </table>
    </section>

    <section id="ai-analysis-facts" ref="facts" tabindex="-1" class="ai-analysis__section"
             data-section="facts" aria-labelledby="ai-analysis-facts-title">
      <h3 id="ai-analysis-facts-title" class="ai-analysis__section-title">{{ t(labels.factsAtRisk) }}</h3>
      <ol v-if="result.factsAtRisk && result.factsAtRisk.length" class="ai-analysis__advices">
        <li v-for="(item, index) in result.factsAtRisk" :key="index" class="ai-analysis__advice" data-fact-at-risk>
          <p class="ai-analysis__advice-meta">
            <span class="ai-analysis__risk" :class="'ai-analysis__risk--' + item.risk">{{ t(labels.risks[item.risk]) }}</span>
            <span class="ai-analysis__fact">{{ item.fact }}</span>
          </p>
          <p class="ai-analysis__advice-text">{{ item.advice }}</p>
          <p class="ai-analysis__advice-foot">
            {{ item.mailboxes.map((mailbox) => t(labels.mailboxes[mailbox])).join(', ') }}<template v-if="item.rules.length">
            · {{ t(labels.fixedBy) }} {{ item.rules.map((rule) => rule.title).join(' · ') }}</template>
          </p>
        </li>
      </ol>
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
