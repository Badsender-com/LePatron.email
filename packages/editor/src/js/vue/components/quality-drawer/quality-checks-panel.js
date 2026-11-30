const Vue = require('vue/dist/vue.common');
const _ = require('lodash');
const { QualityGroup } = require('./quality-group');
const { QualitySummary, readyInfosKey } = require('./quality-summary');
const { SEVERITY_ORDER, SEVERITY_META } = require('./quality-meta');
const { findingItems, checkItems, rowPanelId } = require('./quality-items');
const { commentDraftFor } = require('./quality-actions');
const { goToBlock, findBlockById } = require('../../../ext/block-navigation');

const HIGHLIGHT_CLASS = 'qc-highlight';
// How long "Ignored. Undo" stays under the list.
const UNDO_DELAY_MS = 8000;

function clearHighlight() {
  document
    .querySelectorAll(`.${HIGHLIGHT_CLASS}`)
    .forEach((el) =>
      el.classList.remove(
        HIGHLIGHT_CLASS,
        ...SEVERITY_ORDER.map((s) => `${HIGHLIGHT_CLASS}--${s}`)
      )
    );
}

// The "Checks" tab of the quality drawer: runs the checks, lists their
// results by severity and acts on each one: go to its block, turn it into a
// comment, or ignore it (the ignored ones wait in their own group).
const QualityChecksPanel = Vue.component('QualityChecksPanel', {
  components: { QualityGroup, QualitySummary },
  props: {
    vm: { type: Object, required: true },
    // 'idle' | 'running' | 'done' | 'stale' (the email changed since).
    status: { type: String, default: 'idle' },
    // The server's checks (links, image weight), which come after the others.
    remoteStatus: { type: String, default: 'idle' },
    remoteError: { type: String, default: null },
    // The findings still to deal with, and those the team ignored.
    findings: { type: Array, default: () => [] },
    ignoredFindings: { type: Array, default: () => [] },
    checks: { type: Array, default: () => [] },
    ranAt: { type: Date, default: null },
    // `{ fingerprint }`: the finding whose row to unfold and show.
    focus: { type: Object, default: null },
    // The ready rule (ADR 0020), the rail badge's: nothing to fix, every check
    // judged; infos may be left.
    ready: { type: Boolean, default: false },
    // The user's role may not ignore (quality-drawer.js).
    ignoreLocked: { type: Boolean, default: false },
  },
  data: () => ({
    expandedId: null,
    // Which groups are unfolded, by severity. Kept across re-runs.
    openGroups: SEVERITY_ORDER.reduce((acc, severity) => {
      acc[severity] = !SEVERITY_META[severity].collapsed;
      return acc;
    }, {}),
    showIgnored: false,
    undo: null,
  }),
  computed: {
    items() {
      return findingItems(this.findings, this.t).concat(
        checkItems(this.checks, this.t)
      );
    },
    ignoredItems() {
      return findingItems(this.ignoredFindings, this.t);
    },
    bySeverity() {
      return _.groupBy(this.items, 'severity');
    },
    groups() {
      return SEVERITY_ORDER.map((severity) => ({
        severity,
        meta: SEVERITY_META[severity],
        items: this.bySeverity[severity] || [],
      })).filter((group) => group.items.length);
    },
    counts() {
      return _.mapValues(
        SEVERITY_META,
        (_meta, severity) => (this.bySeverity[severity] || []).length
      );
    },
    hasIssues() {
      return this.findings.length > 0;
    },
    hasResults() {
      return this.status === 'done' || this.status === 'stale';
    },
    canComment() {
      return typeof this.vm.createCommentFromQc === 'function';
    },
    canIgnore() {
      return Boolean(this.vm.quality.canIgnore);
    },
    liveMessage() {
      if (this.status === 'running') return this.t('Running checks…');
      if (this.remoteStatus === 'running') {
        return this.t('Checking links and images…');
      }
      if (!this.hasResults) return '';
      // Ready, infos left or not: said as the card says it.
      if (this.ready && this.status === 'done') {
        return [
          this.t('quality-ready-title'),
          this.counts.info
            ? this.t(readyInfosKey(this.counts.info), {
                count: this.counts.info,
              })
            : '',
        ]
          .filter(Boolean)
          .join(' ');
      }
      const parts = SEVERITY_ORDER.filter(
        (s) => s !== 'success' && this.counts[s] > 0
      ).map((s) =>
        this.t(SEVERITY_META[s].countKey, { count: this.counts[s] })
      );
      return parts.join(', ');
    },
  },
  watch: {
    focus(target) {
      const item = target && this.items.find(
        (i) => i.finding && i.finding.fingerprint === target.fingerprint
      );
      if (!item) return;
      this.openGroups[item.severity] = true;
      this.expandedId = item.id;
      this.$nextTick(() => {
        const panel = document.getElementById(rowPanelId(item.id));
        const row = panel && panel.closest('.qc-row');
        if (!row) return;
        if (row.scrollIntoView) row.scrollIntoView({ block: 'nearest' });
        const head = row.querySelector('.qc-row__head');
        if (head) head.focus();
      });
    },
    items(items) {
      const all = items.concat(this.ignoredItems);
      if (!all.some((item) => item.id === this.expandedId)) {
        this.expandedId = null;
      }
    },
  },
  created() {
    // A timer: not state.
    this.undoTimer = null;
  },
  beforeDestroy() {
    clearHighlight();
    clearTimeout(this.undoTimer);
  },
  methods: {
    t(key, params) {
      return this.vm.t(key, params);
    },
    run() {
      clearHighlight();
      this.vm.quality.run();
    },
    toggleGroup(severity) {
      this.openGroups[severity] = !this.openGroups[severity];
    },
    toggle(item) {
      this.expandedId = this.expandedId === item.id ? null : item.id;
    },
    locate(item) {
      clearHighlight();
      const found = goToBlock(
        this.vm,
        item.blockId,
        (element) =>
          element.classList.add(
            HIGHLIGHT_CLASS,
            `${HIGHLIGHT_CLASS}--${item.severity}`
          ),
        () => this.vm.notifier.warning(this.t('The block could not be shown'))
      );
      if (!found) this.vm.notifier.warning(this.t('comments-block-deleted'));
    },
    comment(item) {
      const draft = commentDraftFor(item, this.t);
      // A block deleted since the run: the comment is about the whole email.
      if (draft.blockId && !findBlockById(this.vm, draft.blockId)) {
        this.vm.notifier.warning(this.t('comments-block-deleted'));
        draft.blockId = null;
      }
      this.vm.createCommentFromQc(draft);
    },
    ignore(item) {
      this.vm.quality.ignore(item.finding);
      clearTimeout(this.undoTimer);
      this.undo = item;
      this.undoTimer = setTimeout(() => {
        this.undo = null;
      }, UNDO_DELAY_MS);
    },
    unignore(item) {
      this.vm.quality.unignore(item.finding);
      // Nothing left to undo once released by hand.
      if (this.undo && this.undo.id === item.id) {
        clearTimeout(this.undoTimer);
        this.undo = null;
      }
    },
    undoIgnore() {
      this.unignore(this.undo);
    },
  },
  template: `
    <div class="qc-panel">
      <div v-if="status === 'idle'" class="qc-drawer__empty">
        <span class="qc-drawer__empty-icon" aria-hidden="true"><span class="lucide lucide-shield-check"></span></span>
        <p class="qc-drawer__empty-title">{{ t('Run quality checks') }}</p>
        <p class="qc-drawer__empty-text">{{ t('Links, images and weight are checked before you send a test.') }}</p>
        <button type="button" class="qc-button qc-button--cta" @click="run">
          <span class="lucide lucide-play" aria-hidden="true"></span>
          {{ t('Run quality checks') }}
        </button>
        <p class="qc-drawer__hint">{{ t('__count__ checks', { count: vm.quality.ruleCount }) }}</p>
        <p v-if="vm.quality.turnedOffCount > 0" class="qc-drawer__hint qc-turned-off">{{ t('__count__ checks turned off by your company or this template', { count: vm.quality.turnedOffCount }) }}</p>
      </div>

      <div v-else-if="status === 'running'" class="qc-drawer__running">
        <span class="qc-running-label"><span class="qc-spinner" aria-hidden="true"></span>{{ t('Running checks…') }}</span>
        <button type="button" class="qc-button qc-button--outline qc-button--sm" @click="vm.quality.cancel()">{{ t('quality-action-cancel') }}</button>
      </div>

      <template v-else>
        <quality-summary
          :status="status"
          :counts="counts"
          :ready="ready"
          :checks-total="checks.length"
          :ran-at="ranAt"
          :remote-status="remoteStatus"
          :remote-error="remoteError"
          :t="t"
          @run="run"
        ></quality-summary>
        <p v-if="vm.quality.turnedOffCount > 0" class="qc-drawer__hint qc-turned-off">{{ t('__count__ checks turned off by your company or this template', { count: vm.quality.turnedOffCount }) }}</p>

        <div class="qc-drawer__list">
          <quality-group
            v-for="group in groups"
            :key="group.severity"
            :id="group.severity"
            :icon="group.meta.icon"
            :label-key="group.meta.groupKey"
            :count-key="group.meta.countKey"
            :items="group.items"
            :open="openGroups[group.severity]"
            :expanded-id="expandedId"
            :can-comment="canComment"
            :can-ignore="canIgnore"
            :ignore-locked="ignoreLocked"
            :t="t"
            @toggle-open="toggleGroup(group.severity)"
            @toggle="toggle"
            @locate="locate"
            @comment="comment"
            @ignore="ignore"
          ></quality-group>

          <quality-group
            v-if="ignoredItems.length"
            id="ignored"
            icon="lucide-ban"
            label-key="quality-group-ignored"
            count-key="__count__ ignored findings"
            :items="ignoredItems"
            :open="showIgnored"
            :expanded-id="expandedId"
            :can-comment="canComment"
            ignored
            :ignore-locked="ignoreLocked"
            :t="t"
            @toggle-open="showIgnored = !showIgnored"
            @toggle="toggle"
            @locate="locate"
            @comment="comment"
            @unignore="unignore"
          ></quality-group>
        </div>

        <div v-if="undo" class="qc-undo" role="status">
          <span>{{ t('Ignored: __title__', { title: undo.title }) }}</span>
          <button type="button" class="qc-link-button" @click="undoIgnore">{{ t('quality-action-undo') }}</button>
        </div>

        <footer class="qc-drawer__footer">
          <button v-if="ready && status === 'done'" type="button" class="qc-button qc-button--outline" @click="run">
            <span class="lucide lucide-refresh-cw" aria-hidden="true"></span>{{ t('Re-run') }}
          </button>
          <button type="button" class="qc-button qc-button--cta qc-button--grow" @click="$emit('send-test')">
            <span class="lucide lucide-send" aria-hidden="true"></span>{{ t('Send a test email') }}
          </button>
        </footer>
      </template>

      <p class="qc-sr-only" aria-live="polite" aria-atomic="false">{{ liveMessage }}</p>
    </div>
  `,
});

module.exports = { QualityChecksPanel, clearHighlight };
