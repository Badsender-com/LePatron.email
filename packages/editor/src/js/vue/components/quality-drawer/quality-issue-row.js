const Vue = require('vue/dist/vue.common');
const { SEVERITY_META } = require('./quality-meta');
const { rowPanelId, lineParts } = require('./quality-items');

// One result of the quality drawer: collapsed to a line, expanded inline to its
// full description and its three actions (the mock-up's: go to block, add a
// comment, ignore). Everything it prints is interpolated as text: a
// description may quote the email's own content (a link label).
const QualityIssueRow = Vue.component('QualityIssueRow', {
  props: {
    item: { type: Object, required: true },
    expanded: { type: Boolean, default: false },
    // Ignored by the team: shown muted, with "Stop ignoring" instead.
    ignored: { type: Boolean, default: false },
    canComment: { type: Boolean, default: false },
    // Whether the choice can be stored on the email (quality-ignores.js).
    canIgnore: { type: Boolean, default: false },
    // Shown but greyed out: the user's role may not ignore.
    ignoreLocked: { type: Boolean, default: false },
    t: { type: Function, required: true },
  },
  computed: {
    meta() {
      return SEVERITY_META[this.item.severity];
    },
    panelId() {
      return rowPanelId(this.item.id);
    },
    lineParts() {
      return lineParts(this.item);
    },
    // Passed checks have nothing to act on.
    isFinding() {
      return Boolean(this.item.finding);
    },
    // A finding at the most severe level of a blocking check: it stops the
    // export, and cannot be ignored.
    isBlocking() {
      return Boolean(this.item.finding && this.item.finding.blocking);
    },
  },
  template: `
    <div class="qc-row" :class="{ 'qc-row--expanded': expanded, 'qc-row--ignored': ignored }" :data-row-id="item.id">
      <button
        type="button"
        class="qc-row__head"
        :aria-expanded="expanded ? 'true' : 'false'"
        :aria-controls="expanded ? panelId : null"
        @click="$emit('toggle')"
      >
        <span
          :class="['lucide', meta.icon, 'qc-row__icon', 'qc-sev--' + item.severity]"
          aria-hidden="true"
        ></span>
        <span class="qc-sr-only">{{ t(meta.labelKey) }}</span>
        <span class="qc-row__main">
          <span class="qc-row__line">
            <!-- The separator ends the part before it: a wrapped line never
                 starts with it. -->
            <span v-for="(part, index) in lineParts" :key="part.className" :class="part.className">{{ part.text }}<span v-if="index < lineParts.length - 1" class="qc-row__sep"> ·</span></span>
            <span v-if="isBlocking" class="qc-row__blocking">{{ t('Blocking') }}</span>
          </span>
          <span v-if="!expanded" class="qc-row__desc">{{ item.description }}</span>
        </span>
        <span class="qc-row__category">{{ item.category }}</span>
      </button>
      <div v-if="expanded" :id="panelId" class="qc-row__panel">
        <p class="qc-row__full">{{ item.description }}</p>
        <div v-if="isFinding" class="qc-row__actions">
          <button v-if="item.blockId" type="button" class="qc-button qc-button--outline qc-button--sm" @click="$emit('locate')">
            <span class="lucide lucide-arrow-right" aria-hidden="true"></span>
            {{ t('Go to block') }}
          </button>
          <button v-if="canComment" type="button" class="qc-button qc-button--ghost qc-button--sm" @click="$emit('comment')">
            <span class="lucide lucide-message-circle" aria-hidden="true"></span>
            {{ t('Add comment') }}
          </button>
          <button v-if="!ignored && canIgnore && !isBlocking" type="button" class="qc-button qc-button--ghost qc-button--sm" :disabled="ignoreLocked" :title="ignoreLocked ? t('quality-ignore-locked') : null" @click="$emit('ignore')">
            <span class="lucide lucide-ban" aria-hidden="true"></span>
            {{ t('quality-action-ignore') }}
          </button>
          <button v-if="ignored" type="button" class="qc-button qc-button--ghost qc-button--sm" :disabled="ignoreLocked" :title="ignoreLocked ? t('quality-ignore-locked') : null" @click="$emit('unignore')">
            <span class="lucide lucide-refresh-cw" aria-hidden="true"></span>
            {{ t('Stop ignoring') }}
          </button>
        </div>
      </div>
    </div>
  `,
});

module.exports = { QualityIssueRow };
