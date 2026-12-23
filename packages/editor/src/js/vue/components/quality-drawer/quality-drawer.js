const Vue = require('vue/dist/vue.common');
const {
  QualityChecksPanel,
  clearHighlight,
} = require('./quality-checks-panel');
const { SendTestPanel } = require('./send-test-panel');
const { CAPABILITIES } = require('../../../../../../shared/access/roles.js');
const koMirror = require('../../mixins/ko-mirror');
const { RightPanelShell } = require('../right-panel/right-panel-shell');

// Frozen: the template reads it, and Vue would otherwise make it reactive.
const TABS = Object.freeze([
  Object.freeze({ name: 'checks', labelKey: 'Quality control' }),
  Object.freeze({ name: 'send', labelKey: 'Send a test' }),
]);

// The quality drawer, "Test your email": the checks of the email and sending
// a test of it, as two tabs. Its state lives on the view model
// (viewModel.quality, see ext/quality/quality-review.js); this only shows it.
const QualityDrawer = Vue.component('QualityDrawer', {
  components: { QualityChecksPanel, SendTestPanel, RightPanelShell },
  mixins: [koMirror],
  props: {
    vm: { type: Object, required: true },
  },
  data: () => ({
    open: false,
    tab: 'checks',
    status: 'idle',
    remoteStatus: 'idle',
    remoteError: null,
    findings: [],
    ignoredFindings: [],
    checks: [],
    ranAt: null,
    // The row a blocking modal asked to show (viewModel.quality.reveal).
    focus: null,
    ready: false,
    issueCount: 0,
    blockingCount: 0,
    // What the send test tab's foot shows (send-test-panel.js).
    sendState: { canSend: false, isSending: false, sent: false },
    // Ignoring is shared by everyone who works on the email, so it takes its
    // own right (`mailing.ignore-quality`): a writer or a reviewer sees the
    // button, greyed out.
    ignoreLocked: true,
  }),
  watch: {
    // Focus and Escape are the right panel's (ext/right-panel.js): the drawer
    // only clears what it highlighted in the canvas.
    open(isOpen) {
      if (!isOpen) clearHighlight();
    },
    // A run started from the foot: its button gives way to « Arrêter le
    // contrôle », then to the results. The focus, left on nothing when its
    // button goes, follows: to the stop button, then to the card that says
    // where the email stands.
    status(value) {
      if (!this.footRun) return;
      if (value !== 'running') this.footRun = false;
      this.$nextTick(() => this.focusAfterRun(value));
    },
  },
  // Mirrored at creation, as the AI panel does: the first render already
  // shows the view model's state; nothing here needs the DOM.
  created() {
    this.tabs = TABS;
    // Whether the running run was started from the foot: not state.
    this.footRun = false;
    const q = this.vm.quality;
    // Each observable feeds its own field: a change repaints only what it
    // touches, instead of every list on every notification.
    this.mirror(this.vm.showQuality, (value) => (this.open = value));
    this.mirror(q.tab, (value) => (this.tab = value));
    this.mirror(q.status, (value) => (this.status = value));
    this.mirror(q.remoteStatus, (value) => (this.remoteStatus = value));
    this.mirror(q.remoteError, (value) => (this.remoteError = value));
    this.mirror(q.activeFindings, (value) => (this.findings = value));
    this.mirror(q.ignoredFindings, (value) => (this.ignoredFindings = value));
    this.mirror(q.checks, (value) => (this.checks = value));
    this.mirror(q.ranAt, (value) => (this.ranAt = value));
    this.mirror(q.ready, (value) => (this.ready = value));
    this.mirror(q.issueCount, (value) => (this.issueCount = value));
    this.mirror(q.blockingCount, (value) => (this.blockingCount = value));
    this.mirror(q.focus, (value) => (this.focus = value));
    // The editor opens before the user is known: locked until they are. The
    // only optional observable: a view model without users leaves it locked.
    this.mirror(
      this.vm.currentUser,
      () => {
        this.ignoreLocked = !this.vm.userCan(
          CAPABILITIES.MAILING_IGNORE_QUALITY
        );
      },
      null,
      { optional: true }
    );
  },
  methods: {
    t(key, params) {
      return this.vm.t(key, params);
    },
    select(name) {
      this.vm.quality.tab(name);
    },
    // A tab chosen from inside a panel: the button that was clicked goes
    // out of view with its panel, so the focus moves to the tab itself.
    goTo(name) {
      this.select(name);
      this.$nextTick(() => {
        const tab = this.$refs[`tab-${name}`];
        if (tab && tab[0]) tab[0].focus();
      });
    },
    // Arrow keys move between tabs, Home and End to the ends, as in any
    // tablist.
    onTabKey(event) {
      if (event.key === 'Home' || event.key === 'End') {
        this.goTo(TABS[event.key === 'Home' ? 0 : TABS.length - 1].name);
        return;
      }
      const i = TABS.findIndex((tab) => tab.name === this.tab);
      const step = event.key === 'ArrowRight' ? 1 : TABS.length - 1;
      this.goTo(TABS[(i + step) % TABS.length].name);
    },
    run() {
      clearHighlight();
      this.vm.quality.run();
    },
    runFromFoot() {
      this.footRun = true;
      this.run();
    },
    // The second click of a double click on « Lancer le contrôle » lands on
    // the stop button, which took its place: it is not a request to stop.
    stop(event) {
      if (event && event.detail > 1) return;
      this.vm.quality.cancel();
    },
    focusAfterRun(status) {
      const active = document.activeElement;
      // The user went elsewhere meanwhile: the focus stays where they put it.
      if (active && active !== document.body) return;
      if (!this.open || this.tab !== 'checks') return;
      const card =
        status !== 'running' &&
        status !== 'idle' &&
        this.$el.querySelector('#qc-tabpanel-checks .qc-status');
      // No card (every check turned off): « Relancer ».
      const target =
        card || this.$refs[`foot-${status}`] || this.$refs['foot-done'];
      if (target) target.focus();
    },
    // Run from the "Send a test" tab: in the background, the user stays on
    // the tab and its banner follows the run.
    runFromSend() {
      this.run();
    },
  },
  template: `
    <right-panel-shell
      class="qc-drawer"
      title-id="qc-drawer-title"
      :title="t('quality-panel-title')"
      :close-label="t('right-panel-close')"
      @close="vm.rightPanel.hide()"
    >
      <template v-slot:nav>
      <div class="qc-tabs" role="tablist" aria-labelledby="qc-drawer-title" @keydown.right.prevent="onTabKey" @keydown.left.prevent="onTabKey" @keydown.home.prevent="onTabKey" @keydown.end.prevent="onTabKey">
        <button
          v-for="item in tabs"
          :key="item.name"
          :ref="'tab-' + item.name"
          type="button"
          role="tab"
          class="qc-tab"
          :class="{ 'qc-tab--active': tab === item.name }"
          :id="'qc-tab-' + item.name"
          :aria-selected="tab === item.name ? 'true' : 'false'"
          :aria-controls="'qc-tabpanel-' + item.name"
          :tabindex="tab === item.name ? 0 : -1"
          @click="select(item.name)"
        >
          {{ t(item.labelKey) }}
        </button>
      </div>
      </template>

      <quality-checks-panel
        v-show="tab === 'checks'"
        id="qc-tabpanel-checks"
        role="tabpanel"
        aria-labelledby="qc-tab-checks"
        class="qc-drawer__tabpanel"
        :vm="vm"
        :status="status"
        :remote-status="remoteStatus"
        :remote-error="remoteError"
        :findings="findings"
        :ignored-findings="ignoredFindings"
        :checks="checks"
        :ran-at="ranAt"
        :focus="focus"
        :ready="ready"
        :issue-count="issueCount"
        :blocking-count="blockingCount"
        :ignore-locked="ignoreLocked"
      ></quality-checks-panel>
      <send-test-panel
        v-show="tab === 'send'"
        id="qc-tabpanel-send"
        role="tabpanel"
        aria-labelledby="qc-tab-send"
        class="qc-drawer__tabpanel"
        :vm="vm"
        :status="status"
        :ready="ready"
        :issue-count="issueCount"
        :blocking-count="blockingCount"
        :checks="checks"
        :remote-status="remoteStatus"
        :active="open && tab === 'send'"
        @show-results="goTo('checks')"
        @state="sendState = $event"
        @run-checks="runFromSend"
      ></send-test-panel>

      <!-- The checks' actions, in the panel's foot (boards q1 to q3). Each
           state has its own button (key): one reused button would take the
           second click of a double click as « Arrêter ». -->
      <template v-if="tab === 'checks'" v-slot:footer>
        <button v-if="status === 'idle'" key="run" ref="foot-idle" type="button" class="qc-button qc-button--cta" @click="runFromFoot">
          <span class="lucide lucide-play" aria-hidden="true"></span>{{ t('quality-run') }}
        </button>
        <button v-else-if="status === 'running'" key="stop" ref="foot-running" type="button" class="qc-button qc-button--outline" @click="stop">
          {{ t('quality-run-stop') }}
        </button>
        <!-- The main action is at the right: running again on results of an
             earlier version, sending a test otherwise. -->
        <template v-else>
          <button v-if="status === 'stale'" key="send-aside" type="button" class="qc-button qc-button--outline" @click="goTo('send')">
            {{ t('quality-send-a-test') }}
          </button>
          <button key="rerun" ref="foot-done" type="button" :class="['qc-button', status === 'stale' ? 'qc-button--cta' : 'qc-button--outline']" @click="runFromFoot">
            <span class="lucide lucide-refresh-cw" aria-hidden="true"></span>{{ t('Re-run') }}
          </button>
          <button v-if="status !== 'stale'" key="send" type="button" class="qc-button qc-button--cta" @click="goTo('send')">
            {{ t('quality-send-a-test') }}
          </button>
        </template>
      </template>
      <template v-else v-slot:footer>
        <button type="submit" form="qc-send-form" class="qc-button qc-button--cta" :disabled="!sendState.canSend">
          <span class="lucide lucide-send" aria-hidden="true"></span>{{ sendState.isSending ? t('sending-test-mails') : sendState.sent ? t('quality-send-again') : t('quality-send-test') }}
        </button>
      </template>
    </right-panel-shell>
  `,
});

module.exports = { QualityDrawer };
