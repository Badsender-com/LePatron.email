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
  <div class="qc-status qc-status--info ai-panel__status-card">
    <span class="lucide lucide-info qc-status__icon" aria-hidden="true"></span>
    <div class="qc-status__body">
      <p class="qc-status__text">
        {{ t(labels.warning) }}
        <template v-if="verifiedOn">
          {{ t(labels.verifiedOn) }} <time :datetime="result.verifiedOn">{{ verifiedOn }}</time>
        </template>
      </p>
    </div>
  </div>

  <div v-if="state.stale && !state.isLoading" class="qc-status qc-status--todo ai-panel__status-card" role="status" data-stale>
    <span class="lucide lucide-refresh-cw qc-status__icon" aria-hidden="true"></span>
    <div class="qc-status__body"><p class="qc-status__text">{{ t(labels.changed) }}</p></div>
  </div>

  <div v-if="state.isCut && result && !state.isLoading" class="qc-status qc-status--info ai-panel__status-card" data-cut>
    <span class="lucide lucide-info qc-status__icon" aria-hidden="true"></span>
    <div class="qc-status__body"><p class="qc-status__text">{{ t(labels.cut) }}</p></div>
  </div>

  <div v-if="state.error" ref="error" tabindex="-1" class="qc-status qc-status--blocking ai-panel__status-card" role="alert">
    <span class="lucide lucide-alert-circle qc-status__icon" aria-hidden="true"></span>
    <div class="qc-status__body"><p class="qc-status__text">{{ t(state.error) }}</p></div>
  </div>

  <p v-if="state.isLoading" ref="progress" tabindex="-1" class="ai-panel__status">
    <span class="qc-spinner" aria-hidden="true"></span>{{ t(labels.running) }}
  </p>

  <template v-else-if="result">
    <div v-if="atRiskCount" key="at-risk" ref="result" tabindex="-1" class="qc-status ai-panel__status-card" :class="state.stale ? 'qc-status--stale' : 'qc-status--todo'">
      <span class="lucide lucide-triangle-alert qc-status__icon" aria-hidden="true"></span>
      <div class="qc-status__body">
        <p class="qc-status__title">{{ t(atRiskCount === 1 ? labels.atRiskCountOne : labels.atRiskCount, { count: atRiskCount }) }}</p>
        <p class="qc-status__text ai-panel__ways">
          <a href="#ai-analysis-facts" class="qc-link-button" data-at-risk-count @click.prevent="goToFacts">{{ t(labels.seeAdvice) }}</a>
        </p>
      </div>
    </div>
    <div v-else key="none-at-risk" ref="result" tabindex="-1" class="qc-status ai-panel__status-card" :class="state.stale ? 'qc-status--stale' : 'qc-status--ready'" data-no-fact-at-risk>
      <span class="lucide lucide-check-circle qc-status__icon" aria-hidden="true"></span>
      <div class="qc-status__body"><p class="qc-status__text">{{ t(labels.noFactAtRisk) }}</p></div>
    </div>

    <ul class="ai-analysis__cards">
      <li v-for="simulation in result.simulations" :key="simulation.restitution"
          class="ai-analysis__card" :data-restitution="simulation.restitution">
        <div class="ai-analysis__head">
          <span class="lucide" :class="iconOf(simulation.restitution)" aria-hidden="true"></span>
          <h3 class="ai-analysis__name">{{ t(labels.restitutions[simulation.restitution]) }}</h3>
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
          <span v-if="simulation.understoodAction" class="ai-analysis__badge ai-analysis__badge--success">
            {{ t(labels.understoodAction) }} {{ simulation.understoodAction }}
          </span>
          <span v-else class="ai-analysis__badge ai-analysis__badge--warning">{{ t(labels.noAction) }}</span>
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

    <section v-if="atRiskCount" id="ai-analysis-facts" ref="facts" tabindex="-1" class="ai-analysis__section"
             data-section="facts" aria-labelledby="ai-analysis-facts-title">
      <h3 id="ai-analysis-facts-title" class="ai-analysis__section-title">{{ t(labels.factsAtRisk) }}</h3>
      <ol class="ai-analysis__advices">
        <li v-for="(item, index) in result.factsAtRisk" :key="index" class="ai-analysis__advice" data-fact-at-risk>
          <p class="ai-analysis__advice-meta">
            <span class="ai-analysis__badge" :class="item.risk === 'not-read' ? 'ai-analysis__badge--error' : 'ai-analysis__badge--warning'">{{ t(labels.risks[item.risk]) }}</span>
            <span class="ai-analysis__fact">{{ item.fact }}</span>
          </p>
          <p class="ai-analysis__advice-text">{{ item.advice }}</p>
          <p class="ai-analysis__advice-foot">
            {{ item.mailboxes.map((mailbox) => t(labels.mailboxes[mailbox])).join(', ') }}<template v-if="item.rules.length">
            · {{ t(labels.fixedBy) }} {{ item.rules.map((rule) => rule.title).join(' · ') }}</template>
          </p>
        </li>
      </ol>
    </section>

    <details v-if="result.unread && result.unread.length" class="ai-analysis__section" data-section="unread">
      <summary><h3 class="ai-analysis__section-title">{{ t(labels.unread, { count: result.unread.length }) }}</h3></summary>
      <ul class="ai-analysis__list">
        <li v-for="(item, index) in result.unread" :key="index">
          <span class="ai-analysis__label">{{ item.content }}</span> {{ item.information }}
        </li>
      </ul>
    </details>

    <details v-if="result.limits && result.limits.length" class="ai-analysis__section" data-section="limits">
      <summary><h3 class="ai-analysis__section-title">{{ t(labels.limits, { count: result.limits.length }) }}</h3></summary>
      <ul class="ai-analysis__list">
        <li v-for="(limit, index) in result.limits" :key="index">{{ limit }}</li>
      </ul>
    </details>
  </template>
</div>
`;
