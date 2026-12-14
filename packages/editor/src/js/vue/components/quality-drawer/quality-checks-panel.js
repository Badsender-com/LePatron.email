const Vue = require('vue/dist/vue.common');
const _ = require('lodash');
const { QualityGroup } = require('./quality-group');
const { QualitySummary, readyInfosKey } = require('./quality-summary');
const { statusCardOf } = require('./quality-verdict');
const { SEVERITY_ORDER, SEVERITY_META } = require('./quality-meta');
const { findingItems, checkItems, rowPanelId } = require('./quality-items');
const { commentDraftFor } = require('./quality-actions');
const {
  activeRowIds,
  headOfRow,
  focusTargetAfter,
  ignoredToggle,
} = require('./quality-row-focus');
const { RightPanelState } = require('../right-panel/right-panel-state');
const { goToBlock, findBlockById } = require('../../../ext/block-navigation');

const HIGHLIGHT_CLASS = 'qc-highlight';
// How long "Ignored. Undo" stays at the bottom of the panel.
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
  components: { QualityGroup, QualitySummary, RightPanelState },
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
    // What is left to fix, and what of it blocks the export.
    issueCount: { type: Number, default: 0 },
    blockingCount: { type: Number, default: 0 },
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
      if (!this.hasResults) return '';
      const stale = this.status === 'stale';
      // Said as the card says it (quality-verdict.js): results of an earlier
      // version keep what they said, and say they are to run again; they
      // never say the email is ready. No check, no verdict: nothing to say.
      const card = statusCardOf(
        {
          ready: this.ready,
          issueCount: this.issueCount,
          blockingCount: this.blockingCount,
          total: this.checks.length,
          remoteStatus: this.remoteStatus,
          stale,
        },
        this.t
      );
      const infos =
        card && card.textKey === 'quality-ready-text' && this.counts.info
          ? this.t(readyInfosKey(this.counts.info), { count: this.counts.info })
          : '';
      return [
        card && card.title,
        infos,
        stale && this.t('The results date from before your last changes'),
        this.remoteStatus === 'running' &&
          this.t('Checking links and images…'),
      ]
        .filter(Boolean)
        .join('. ');
    },
    readyToRunText() {
      const count = this.vm.quality.ruleCount;
      return this.t(
        count === 1 ? 'quality-ready-to-run-one' : 'quality-ready-to-run',
        { count }
      );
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
    // A ready email leaves only its infos to read (board q3): they show
    // when it turns ready, unless the user folded them.
    ready(isReady) {
      if (isReady) this.openInfos();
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
    // The groups the user folded, by severity: never unfolded for them.
    this.foldedByUser = {};
    if (this.ready) this.openInfos();
  },
  beforeDestroy() {
    clearHighlight();
    clearTimeout(this.undoTimer);
  },
  methods: {
    t(key, params) {
      return this.vm.t(key, params);
    },
    openInfos() {
      if (!this.foldedByUser.info) this.openGroups.info = true;
    },
    toggleGroup(severity) {
      const open = !this.openGroups[severity];
      if (!open) this.foldedByUser[severity] = true;
      this.openGroups[severity] = open;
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
    // The ignored row leaves the list with the button that had the focus:
    // the focus goes to the next row, the one before when it was the last,
    // the ignored group's title when none is left, as a resolved comment's.
    ignore(item) {
      const before = activeRowIds(this.$el);
      const at = before.indexOf(item.id);
      this.vm.quality.ignore(item.finding);
      clearTimeout(this.undoTimer);
      this.undo = item;
      this.undoTimer = setTimeout(() => this.dropUndo(), UNDO_DELAY_MS);
      this.$nextTick(() => {
        const target = focusTargetAfter(this.$el, before, at);
        if (target) target.focus();
      });
    },
    // The notice goes: a focus on its « Annuler » goes to the ignored group.
    dropUndo() {
      const notice = this.$el.querySelector('.qc-undo');
      const hadFocus = notice && notice.contains(document.activeElement);
      this.undo = null;
      if (!hadFocus) return;
      this.$nextTick(() => {
        const toggle = ignoredToggle(this.$el);
        if (toggle) toggle.focus();
      });
    },
    unignore(item) {
      this.vm.quality.unignore(item.finding);
      // Nothing left to undo once released by hand.
      if (this.undo && this.undo.id === item.id) {
        clearTimeout(this.undoTimer);
        this.undo = null;
      }
    },
    // The row is back in its group, unfolded for it, and takes the focus.
    undoIgnore() {
      const item = this.undo;
      this.unignore(item);
      this.openGroups[item.severity] = true;
      this.$nextTick(() => {
        const head = headOfRow(this.$el, item.id);
        if (head) head.focus();
      });
    },
  },
  template: `
    <div class="qc-panel qc-panel--checks">
      <!-- Before a run (board q1): what will be checked; « Lancer le
           contrôle » is the panel's foot. -->
      <div v-if="status === 'idle'" class="qc-drawer__empty">
        <span class="lucide lucide-shield-check qc-drawer__empty-icon" aria-hidden="true"></span>
        <p class="qc-drawer__empty-title">{{ readyToRunText }}</p>
        <p class="qc-drawer__empty-text">{{ t('quality-ready-to-run-text') }}</p>
        <p v-if="vm.quality.turnedOffCount > 0" class="qc-drawer__empty-text qc-turned-off">{{ t('__count__ checks turned off by your company or this template', { count: vm.quality.turnedOffCount }) }}</p>
      </div>

      <!-- Under way: the loading state of every panel (board v3-shell). -->
      <right-panel-state v-else-if="status === 'running'" kind="loading" class="qc-drawer__running" :text="t('Running checks…')"></right-panel-state>

      <template v-else>
        <quality-summary
          :status="status"
          :counts="counts"
          :ready="ready"
          :issue-count="issueCount"
          :blocking-count="blockingCount"
          :checks-total="checks.length"
          :ran-at="ranAt"
          :remote-status="remoteStatus"
          :remote-error="remoteError"
          :t="t"
        ></quality-summary>
        <p v-if="vm.quality.turnedOffCount > 0" class="qc-drawer__hint qc-turned-off">{{ t('__count__ checks turned off by your company or this template', { count: vm.quality.turnedOffCount }) }}</p>

        <div class="qc-drawer__list">
          <quality-group
            v-for="group in groups"
            :key="group.severity"
            :id="group.severity"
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

        <div class="qc-undo-region" role="status">
          <div v-if="undo" class="qc-undo">
            <span>{{ t('Ignored: __title__', { title: undo.title }) }}</span>
            <button type="button" class="qc-link-button" @click="undoIgnore">{{ t('quality-action-undo') }}</button>
          </div>
        </div>

      </template>

      <p class="qc-sr-only" aria-live="polite" aria-atomic="false">{{ liveMessage }}</p>
    </div>
  `,
});

module.exports = { QualityChecksPanel, clearHighlight };
