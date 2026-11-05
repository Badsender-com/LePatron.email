const Vue = require('vue/dist/vue.common');
const { RecipientsField } = require('./recipients-field');
const { ShareLinkPanel } = require('./share-link-panel');
const { wasJudged } = require('../../../ext/quality/quality-counts');
const {
  fetchEmailGroups,
  sendTestEmail,
} = require('../send-test/send-test-api');
const { formatTime } = require('./quality-items');

// The "Send a test" tab of the quality drawer: the recipients, an optional
// saved list, and a word on what the quality review found. What is left to
// fix never stops the send: it is only recalled, with a way back to the
// results; in red only when something blocks the export (decision 6), and
// then said in words too. Results of an earlier version keep what they said,
// with a word that they are stale. Running the checks from here leaves the
// user on this tab: the banner follows the run.
//
// Escape in the recipients field closes the drawer, as anywhere in it: the
// drawer is a non-modal dialog, and what was typed stays (the tab is only
// hidden, never destroyed).
const SendTestPanel = Vue.component('SendTestPanel', {
  components: { RecipientsField, ShareLinkPanel },
  props: {
    vm: { type: Object, required: true },
    // What the last review found: 'idle' | 'running' | 'done' | 'stale'.
    status: { type: String, default: 'idle' },
    // The ready rule (ADR 0020), and what is left to fix when not ready.
    ready: { type: Boolean, default: false },
    issueCount: { type: Number, default: 0 },
    blockingCount: { type: Number, default: 0 },
    // The checks of the last run, to count those that could not run.
    checks: { type: Array, default: () => [] },
    // The server's checks come after the others: 'running' while awaited.
    remoteStatus: { type: String, default: 'idle' },
    // The tab is shown.
    active: { type: Boolean, default: false },
  },
  data: () => ({
    // The addresses and the saved list, as chips (recipients-field.js).
    chips: [],
    // An address typed and not yet a chip: enough to send, once checked.
    hasDraft: false,
    emailGroups: [],
    groupsRequested: false,
    isSending: false,
    // The last test sent: { count, at }.
    sent: null,
  }),
  computed: {
    recipients() {
      return this.chips
        .filter((chip) => chip.kind === 'email')
        .map((chip) => chip.value)
        .join(';');
    },
    selectedGroup() {
      return this.chips.find((chip) => chip.kind === 'list') || null;
    },
    recipientCount() {
      return this.chips.reduce(
        (sum, chip) => sum + (chip.kind === 'list' ? chip.count || 0 : 1),
        0
      );
    },
    // What the banner says: 'running', 'idle', 'results' or nothing.
    banner() {
      if (this.status === 'running') return 'running';
      if (this.status === 'idle') return 'idle';
      if (this.remoteStatus === 'running') return 'running';
      // Every check turned off: no verdict, nothing to recall.
      if (!this.checks.length && !this.issueCount) return null;
      if (this.stale) return 'results';
      if (this.ready) return null;
      return this.issueCount || this.notRunCount ? 'results' : null;
    },
    stale() {
      return this.status === 'stale';
    },
    notRunCount() {
      return this.checks.length - this.checks.filter(wasJudged).length;
    },
    // What the last run left: the points to fix, else the checks that could
    // not run; none when it found the email ready.
    verdict() {
      const count = this.issueCount;
      const blocking = this.blockingCount;
      if (count) {
        let key =
          count === 1 ? 'send-test-banner-issues-one' : 'send-test-banner-issues';
        if (blocking && count === 1) key = 'send-test-banner-one-blocking';
        else if (blocking === 1) key = 'send-test-banner-blocking-one';
        else if (blocking) key = 'send-test-banner-blocking';
        return this.t(key, { count, blocking });
      }
      if (this.ready || !this.notRunCount) return '';
      return this.notRunCount === 1
        ? this.t('send-test-banner-not-run-one')
        : this.t('send-test-banner-not-run', { count: this.notRunCount });
    },
    bannerText() {
      const stale = this.stale ? this.t('send-test-banner-stale') : '';
      return [this.verdict, stale].filter(Boolean).join(' ');
    },
    bannerIcon() {
      if (this.blockingCount) return 'lucide-alert-circle';
      if (this.issueCount) return 'lucide-triangle-alert';
      if (this.verdict) return 'lucide-circle-slash';
      return 'lucide-rotate-ccw';
    },
    // Run again when the results may be wrong (stale, or a check that could
    // not run); see the checks otherwise.
    canRerun() {
      return this.stale || !this.issueCount;
    },
    seeKey() {
      return this.stale || this.issueCount
        ? 'send-test-banner-see-checks'
        : 'See the results';
    },
    canSend() {
      return !this.isSending && (this.chips.length > 0 || this.hasDraft);
    },
    // What the panel's foot shows of the send (quality-drawer.js).
    state() {
      return {
        canSend: this.canSend,
        isSending: this.isSending,
        sent: Boolean(this.sent),
      };
    },
  },
  watch: {
    state: {
      immediate: true,
      handler(state) {
        this.$emit('state', state);
      },
    },
    // The saved lists are asked for the first time the tab is shown: most
    // editing sessions never open it.
    active: {
      immediate: true,
      handler(isActive) {
        if (isActive && !this.groupsRequested) this.loadGroups();
      },
    },
  },
  methods: {
    t(key, params) {
      return this.vm.t(key, params);
    },
    sentAt() {
      return this.sent ? formatTime(this.sent.at) : '';
    },
    loadGroups() {
      this.groupsRequested = true;
      fetchEmailGroups(this.vm)
        .then((groups) => {
          this.emailGroups = groups;
        })
        .catch((error) => {
          console.error('Loading the lists of addresses failed', error);
          this.vm.notifier.error(
            this.t('The saved lists of addresses could not be loaded')
          );
        });
    },
    send() {
      // An address typed and not yet a chip joins the others first.
      const field = this.$refs.recipients;
      if (field && !field.commit()) return;
      if (!this.canSend) return;
      // One export: the quality review judges the very HTML that is sent,
      // without opening anything (the user is sending, not reviewing).
      let html;
      try {
        html = this.vm.exportHTML();
      } catch (error) {
        // Nothing to send; a second export would only fail again.
        console.error('Exporting the test failed', error);
        this.vm.notifier.error(this.t('send-test-error'));
        return;
      }
      this.isSending = true;
      try {
        if (this.vm.quality) this.vm.quality.review({ html, silent: true });
      } catch (error) {
        console.error('Quality review of the test failed', error);
      }
      sendTestEmail(this.vm, {
        recipients: this.recipients,
        emailsGroupId: this.selectedGroup && this.selectedGroup.code,
        html,
      })
        // Said in the tab (board q5): the count is the server's, the typed
        // addresses and the list's without their duplicates.
        .then((response) => {
          const result = response && response.data && response.data.result;
          this.sent = {
            count: Array.isArray(result) ? result.length : this.recipientCount,
            at: new Date(),
          };
        })
        .catch(() => this.vm.notifier.error(this.t('send-test-error')))
        .finally(() => {
          // The drawer stays open: the user may send again, or go on fixing.
          this.isSending = false;
        });
    },
  },
  template: `
    <div class="qc-send">
      <div v-if="banner === 'running'" class="qc-notice" role="status">
        <span class="qc-spinner" aria-hidden="true"></span>
        <span class="qc-notice__text">{{ status === 'running' ? t('Running checks…') : t('Checking links and images…') }}</span>
      </div>
      <div
        v-else-if="banner === 'results'"
        class="qc-notice qc-notice--stacked"
        :class="blockingCount > 0 ? 'qc-notice--error' : issueCount > 0 ? 'qc-notice--warning' : ''"
        role="status"
      >
        <span class="lucide" :class="bannerIcon" aria-hidden="true"></span>
        <span class="qc-notice__text">{{ bannerText }}</span>
        <span class="qc-notice__actions">
          <button v-if="canRerun" type="button" class="qc-link-button" @click="$emit('run-checks')">{{ t('send-test-banner-rerun') }}</button>
          <button type="button" class="qc-link-button" @click="$emit('show-results')">{{ t(seeKey) }}</button>
        </span>
      </div>
      <div v-else-if="banner === 'idle'" class="qc-notice" role="status">
        <span class="lucide lucide-info" aria-hidden="true"></span>
        <span class="qc-notice__text">{{ t('The quality checks have not run on this version yet') }}</span>
        <button type="button" class="qc-link-button" @click="$emit('run-checks')">{{ t('Run quality checks') }}</button>
      </div>

      <div v-if="sent" class="qc-notice qc-notice--success" role="status">
        <span class="lucide lucide-check-circle" aria-hidden="true"></span>
        <span class="qc-notice__text">{{ t(sent.count === 1 ? 'quality-test-sent-one' : 'quality-test-sent', { count: sent.count, when: sentAt() }) }}</span>
      </div>

      <!-- Sent from the panel's foot: its button names this form. -->
      <form id="qc-send-form" class="qc-send__form" @submit.prevent="send">
        <recipients-field
          ref="recipients"
          v-model="chips"
          :lists="emailGroups"
          :label="t('quality-recipients')"
          :t="t"
          @draft="hasDraft = $event"
        ></recipients-field>
      </form>

      <share-link-panel :vm="vm" :active="active"></share-link-panel>
    </div>
  `,
});

module.exports = { SendTestPanel };
