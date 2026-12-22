'use strict';

/**
 * Markup of the AI panel (ADR 0010), kept out of the component so neither file
 * grows past what is comfortable to read. Its header, close and back arrow are
 * the right panels' shell (ADR 0020); buttons, notices and spinner come from
 * their shared kit (badsender-right-panel-ui.less).
 *
 * Two views: the lists of actions (the selected field's, its block's, the
 * whole email's, one markup for all), and the steps of the action under way, rendered by the
 * component of its family (ai-proposals-steps.js for text generation).
 */

module.exports = `
<right-panel-shell
  ref="shell"
  class="ai-panel"
  title-id="ai-panel-title"
  :title="session ? nameOf(session.state.action, session.state.target) : t('ai-panel-title')"
  :close-label="t('right-panel-close')"
  :back-label="session ? t('ai-panel-back') : ''"
  @back="showList()"
  @close="vm.rightPanel.hide()"
  @keydown.native.esc="onEscape"
>
  <div class="ai-panel__body" :class="{ 'ai-panel__body--targeted': !session && target.kind !== 'email' }">
    <p class="qc-sr-only" aria-live="polite">{{ liveMessage }}</p>

    <!-- The list (boards a1, a2): under a selection, the path to it, then
         the actions of the level picked, the finest one first. Each button is
         named by its action, its description said apart. -->
    <template v-if="!session">
      <p v-if="target.kind === 'email'" class="ai-panel__invite">
        <span class="lucide lucide-box" aria-hidden="true"></span>
        {{ t('ai-panel-select-invite') }}
      </p>
      <target-path v-if="levels.length > 1" :label="t('ai-panel-target')" hide-label
                   :value="level" :levels="levels" @input="pickedLevel = $event"></target-path>
      <template v-for="section in sections">
        <h3 :id="section.id" :key="section.id" class="ai-panel__section" :class="{ 'qc-sr-only': levels.length > 1 }">
          {{ t(section.title) }}<span v-for="name in section.meta" class="ai-panel__section-meta"> · {{ name }}</span>
        </h3>
        <ul v-if="section.actions.length" :key="section.id + '-list'" class="ai-panel__actions" :aria-labelledby="section.id">
          <li v-for="(item, i) in section.actions" :key="item.id">
            <button type="button" class="ai-panel__action" :class="{ 'ai-panel__action--first': i === 0 && section.target.kind !== 'email' }"
                    :aria-labelledby="section.id + '-' + item.id + '-name'"
                    :aria-describedby="descriptionOf(item, section.target) ? section.id + '-' + item.id + '-desc' : null"
                    @click="openAction(item.id, section.target)">
              <span :class="['lucide', iconOf(item.id), 'ai-panel__action-icon']" aria-hidden="true"></span>
              <span class="ai-panel__action-text">
                <span :id="section.id + '-' + item.id + '-name'" class="ai-panel__action-name">{{ nameOf(item.id, section.target) }}</span>
                <span v-if="descriptionOf(item, section.target)" :id="section.id + '-' + item.id + '-desc'" class="ai-panel__action-desc">{{ descriptionOf(item, section.target) }}</span>
              </span>
              <span class="lucide lucide-chevron-right ai-panel__action-chevron" aria-hidden="true"></span>
            </button>
          </li>
        </ul>
        <p v-else-if="section.empty" :key="section.id + '-empty'" class="ai-panel__hint">{{ t(section.empty) }}</p>
      </template>
      <p class="ai-panel__note">{{ t('ai-panel-list-note') }}</p>
    </template>

    <template v-else>
      <!-- Said through the panel's live region as it appears. -->
      <p v-if="selectionChanged" class="qc-notice ai-panel__moved">
        <span class="qc-notice__text">{{ t('ai-panel-selection-changed') }}</span>
        <button type="button" class="qc-link-button" @click="showList(selectionChanged)">
          {{ t('ai-panel-see-its-actions') }}
        </button>
      </p>

      <component ref="steps" :is="stepsOf(session)" :key="sessionKey" :vm="vm" :session="session" :action="sessionAction"
                 :labels-of="labelsOf" @open-action="openAction" @announce="announce" @changed="refresh"
                 @footer="footer = $event" @back="showList()"></component>
    </template>
  </div>

  <template v-if="session && footer.length" v-slot:footer>
    <button v-for="button in footer" :key="button.id" type="button"
            :class="['qc-button', button.primary ? 'qc-button--cta' : 'qc-button--outline']"
            :data-footer-id="button.id" :aria-disabled="button.disabled ? 'true' : null"
            @click="onFooter(button.id)" @keydown="onFooterKey">
      <span v-if="button.icon" :class="['lucide', button.icon]" aria-hidden="true"></span>{{ button.label }}
    </button>
  </template>
</right-panel-shell>
`;
