'use strict';

/**
 * Markup of the steps of the rephrasing (ADR 0043): the request, the questions,
 * the versions, the confirmation. Its main buttons are the panel's foot (footerButtons).
 */

// The status card of the panel (design system, « Status card and notice »).
const card = ({ tone, icon, text, attrs = '' }) => `
  <div class="qc-status qc-status--${tone} ai-panel__status-card" ${attrs}>
    <span class="lucide lucide-${icon} qc-status__icon" aria-hidden="true"></span>
    <div class="qc-status__body"><p class="qc-status__text">{{ ${text} }}</p></div>
  </div>`;

const currentText = `
    <div v-if="currentText" class="ai-panel__current-card">
      <p class="ai-panel__label">{{ t('ai-rephrase-current') }}</p>
      <p class="ai-panel__current"><marked-text :text="currentText"></marked-text></p>
    </div>`;

const newFigures = (fields, attrs = '') => `
              <span v-if="${fields}.length" ${attrs} class="ai-panel__to-check">{{ t('ai-rephrase-new-figures', { figures: ${fields}.join(', ') }) }}</span>`;

const request = `
  <template v-if="step === 'request'">
    ${card({
      tone: 'info',
      icon: 'info',
      text: 't(blocked)',
      attrs: 'v-if="blocked"',
    })}
    ${currentText}
    ${card({
      tone: 'info',
      icon: 'info',
      text: `t('ai-rephrase-none')`,
      attrs: 'v-if="state.nothingNew && !state.versions.length"',
    })}
    <div v-if="!blocked" class="ai-panel__orientations" role="radiogroup" aria-labelledby="ai-rephrase-orientation">
      <div class="ai-panel__orientations-head">
        <p id="ai-rephrase-orientation" ref="request" tabindex="-1" class="ai-panel__label">{{ t('ai-rephrase-orientation') }}</p>
        <button v-if="orientation" type="button" class="qc-link-button" @click="orientation = null">{{ t('ai-rephrase-no-orientation') }}</button>
      </div>
      <div v-for="(orientations, family) in families" :key="family" role="group" :aria-labelledby="'ai-rephrase-family-' + family">
        <p :id="'ai-rephrase-family-' + family" class="ai-panel__legend">{{ t('ai-rephrase-family-' + family) }}</p>
        <div class="ai-panel__pills">
          <label v-for="id in orientations" :key="id" class="ai-panel__pill-option">
            <input type="radio" name="ai-rephrase-orientation" class="qc-sr-only" :value="id" v-model="orientation" />
            <span class="ai-panel__pill">{{ t('ai-rephrase-' + id) }}</span>
          </label>
        </div>
      </div>
    </div>
  </template>`;

// Asked in place of the versions, when none could be written.
const questions = `
  <template v-if="step === 'questions'">
    <div ref="questions" tabindex="-1" class="qc-status qc-status--info ai-panel__status-card">
      <span class="lucide lucide-info qc-status__icon" aria-hidden="true"></span>
      <div class="qc-status__body">
        <p class="qc-status__title">{{ t('ai-rephrase-questions-title') }}</p>
        <p class="qc-status__text">{{ t('ai-rephrase-questions-text') }}</p>
        <p class="qc-status__text ai-panel__ways">
          <button type="button" class="qc-link-button" :disabled="state.isLoading" @click="changeRequest">{{ t('ai-rephrase-change-request') }}</button>
        </p>
      </div>
    </div>
    ${currentText}
    ${card({
      tone: 'info',
      icon: 'info',
      text: `t('ai-rephrase-none')`,
      attrs: 'v-if="state.nothingNew"',
    })}
    <div v-for="(item, index) in state.questions" :key="index" class="ai-panel__question">
      <label :for="'ai-rephrase-answer-' + index" class="ai-panel__label">{{ item.question }}</label>
      <p v-if="item.hint" :id="'ai-rephrase-hint-' + index" class="ai-panel__hint">{{ item.hint }}</p>
      <textarea :id="'ai-rephrase-answer-' + index" class="ai-panel__brief" :value="answers[index]" rows="2" :maxlength="maxAnswer"
                :aria-describedby="item.hint ? 'ai-rephrase-hint-' + index : null"
                @input="$set(answers, index, $event.target.value)"></textarea>
    </div>
  </template>`;

// The texts of a block, before and after, each to take or to leave; then those
// that keep their text whatever the user does, and why.
const blockVersion = `
    <template v-if="blockVersion">
      <p id="ai-rephrase-versions" ref="versions" tabindex="-1" class="ai-panel__legend">{{ t('ai-rephrase-block-version') }}</p>
      <span class="ai-panel__angle ai-panel__angle--alone">{{ blockVersion.angle }}</span>
      <div class="ai-panel__proposals" role="group" aria-labelledby="ai-rephrase-versions">
        <label v-for="field in blockVersion.fields" :key="field.path" class="ai-panel__proposal ai-panel__proposal--choice"
               :class="{ 'ai-panel__proposal--picked': !state.unticked.includes(field.path) }">
          <input type="checkbox" class="ai-panel__tick" :value="field.path" :checked="!state.unticked.includes(field.path)"
                 :aria-labelledby="'ai-rephrase-role-' + field.path + ' ai-rephrase-after-' + field.path"
                 :aria-describedby="'ai-rephrase-before-' + field.path + (field.newFigures.length ? ' ai-rephrase-figures-' + field.path : '')" @change="session.toggleField(field.path)" />
          <span class="ai-panel__card ai-panel__card--fields">
            <span :id="'ai-rephrase-role-' + field.path" class="ai-panel__label">{{ roleOf(state.sources[field.path].role) }}</span>
            <span :id="'ai-rephrase-before-' + field.path" class="ai-panel__original"><span class="qc-sr-only">{{ t('ai-panel-correction-before') }} </span><marked-text :text="state.sources[field.path].text"></marked-text></span>
            <span :id="'ai-rephrase-after-' + field.path" class="ai-panel__text"><span class="qc-sr-only">{{ t('ai-panel-correction-after') }} </span><marked-text :text="field.text"></marked-text></span>${newFigures(
              'field.newFigures',
              `:id="'ai-rephrase-figures-' + field.path"`
            )}
          </span>
        </label>
      </div>
      <div v-if="blockVersion.leftOut.length || state.aside.length" class="ai-panel__kept">
        <p class="ai-panel__label">{{ t('ai-rephrase-kept') }}</p>
        <ul>
          <li v-for="field in blockVersion.leftOut" :key="field.path">
            <strong>{{ roleOf(state.sources[field.path].role) }}</strong> « <marked-text :text="state.sources[field.path].text"></marked-text> » : {{ t('ai-rephrase-rule-' + field.rule) }}
          </li>
          <li v-for="(field, index) in state.aside" :key="'aside-' + index">
            <strong>{{ roleOf(field.role) }}</strong> : {{ t('ai-rephrase-rule-' + field.reason) }}
          </li>
        </ul>
      </div>
    </template>`;

const versions = `
  <template v-if="step === 'versions'">
    <p class="ai-panel__asked">
      <span>{{ t('ai-rephrase-asked') }} <strong>{{ asked }}</strong></span>
      <button type="button" class="qc-link-button" :disabled="state.isLoading" @click="changeRequest">{{ t('ai-rephrase-change-request') }}</button>
    </p>
    ${currentText}
    ${card({
      tone: 'info',
      icon: 'info',
      text: `t('ai-rephrase-nothing-new')`,
      attrs: 'v-if="state.nothingNew"',
    })}
    ${card({
      tone: 'todo',
      icon: 'triangle-alert',
      text: `t('ai-rephrase-stale')`,
      attrs: 'v-if="state.stale" ref="stale" tabindex="-1" role="alert"',
    })}
    ${card({
      tone: 'todo',
      icon: 'triangle-alert',
      text: `t('ai-rephrase-loses-style')`,
      attrs: 'v-if="losesStyle"',
    })}
    ${blockVersion}
    <template v-else>
    <p id="ai-rephrase-versions" ref="versions" tabindex="-1" class="ai-panel__legend">{{ t('ai-rephrase-versions') }}</p>
    <p v-if="state.dropped" class="ai-panel__hint">{{ tCount('ai-rephrase-dropped', state.dropped) }}</p>
    <div class="ai-panel__proposals" role="radiogroup" aria-labelledby="ai-rephrase-versions">
      <label v-for="(version, index) in state.versions" :key="index"
             class="ai-panel__proposal ai-panel__proposal--choice"
             :class="{ 'ai-panel__proposal--picked': state.selectedIndex === index }">
        <input type="radio" name="ai-rephrase-version" :value="index" :checked="state.selectedIndex === index"
               :aria-labelledby="'ai-rephrase-text-' + index" :aria-describedby="'ai-rephrase-facts-' + index"
               @change="session.select(index)" />
        <span class="ai-panel__card">
          <marked-text :id="'ai-rephrase-text-' + index" class="ai-panel__text" :text="version.fields[0].text"></marked-text>
          <span :id="'ai-rephrase-facts-' + index" class="ai-panel__card">
              <span class="ai-panel__angle ai-panel__angle--alone">{{ version.angle }}</span>${newFigures('version.fields[0].newFigures')}
          </span>
        </span>
      </label>
    </div>
    </template>
  </template>`;

const applied = `
  <template v-if="step === 'applied'">
    <div ref="applied" tabindex="-1" class="qc-status qc-status--ready ai-panel__status-card ai-panel__applied">
      <span class="lucide lucide-check-circle qc-status__icon" aria-hidden="true"></span>
      <div class="qc-status__body">
        <p class="qc-status__title">{{ t(isDuplicated ? 'ai-rephrase-duplicated' : 'ai-rephrase-replaced') }}</p>
        <p class="qc-status__text">{{ isDuplicated ? t('ai-rephrase-duplicated-hint') + ' ' : '' }}{{ t('ai-rephrase-save-hint') }}</p>
      </div>
    </div>
    ${card({
      tone: 'blocking',
      icon: 'alert-circle',
      text: `t('ai-rephrase-undo-changed')`,
      attrs: 'v-if="undoRefused" role="alert"',
    })}
  </template>`;

// The instruction, where a comment is written (design system, « Instruction of
// an AI action »).
const compose = `
  <div v-if="step === 'request' && !blocked" class="ai-panel__compose">
    <label for="ai-rephrase-instruction" class="qc-sr-only">{{ t('ai-rephrase-instruction') }}</label>
    <textarea id="ai-rephrase-instruction" class="ai-panel__brief" v-model="instruction" rows="4"
              :maxlength="maxInstruction" :placeholder="t('ai-rephrase-instruction-placeholder')"></textarea>
  </div>`;

module.exports = `
<div class="ai-panel__steps" @keydown="onKeydown">
  ${card({
    tone: 'blocking',
    icon: 'alert-circle',
    text: 't(state.error)',
    attrs: 'v-if="state.error && state.error !== blocked" role="alert"',
  })}
  ${request}
  ${questions}
  ${versions}
  ${applied}
  <p v-if="state.isLoading" class="ai-panel__status">
    <span class="qc-spinner" aria-hidden="true"></span>{{ t('ai-panel-loading') }}
  </p>
  ${compose}
</div>
`;
