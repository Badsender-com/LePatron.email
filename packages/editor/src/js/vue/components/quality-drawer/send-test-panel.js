const Vue = require('vue/dist/vue.common');
const { RecipientsField, countRecipients } = require('./recipients-field');
const { ShareLinkPanel } = require('./share-link-panel');
const { wasJudged } = require('../../../ext/quality/quality-counts');
const {
  fetchEmailGroups,
  sendTestEmail,
} = require('../send-test/send-test-api');
const { formatTime } = require('./quality-items');
const { statusCardOf } = require('./quality-verdict');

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
    // The last test sent: { count, at, failed, subject }. Gone once the
    // recipients change, and when a new send starts.
    sent: null,
    // What the live region says: emptied at each send, filled once it is
    // answered, so that a second identical send is heard too.
    announcement: '',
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
      return countRecipients(this.chips);
    },
    // What the tab says of the last send (board q5): to how many it went,
    // when, with which subject, and the addresses it could not reach.
    sentText() {
      const sent = this.sent;
      if (!sent) return '';
      const parts = [
        this.t(sent.count === 1 ? 'quality-test-sent-one' : 'quality-test-sent', {
          count: sent.count,
          when: formatTime(sent.at),
        }),
      ];
      if (sent.subject) {
        parts.push(this.t('quality-test-sent-subject', { subject: sent.subject }));
      }
      if (sent.failed.length) {
        parts.push(
          this.t(
            sent.failed.length === 1
              ? 'quality-test-failed-one'
              : 'quality-test-failed',
            { count: sent.failed.length, list: sent.failed.join(', ') }
          )
        );
      }
      return parts.join(' ');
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
    // The checks tab's card for the same results.
    // Only for what is left to fix or could not run: a ready email, stale, is
    // said by the notice, the card's text needs the run's time.
    card() {
      const card = this.cardOfResults;
      return card && ['todo', 'blocking', 'incomplete'].includes(card.kind)
        ? card
        : null;
    },
    cardOfResults() {
      return statusCardOf(
        {
          ready: this.ready,
          issueCount: this.issueCount,
          blockingCount: this.blockingCount,
          total: this.checks.length,
          remoteStatus: this.remoteStatus,
          stale: this.stale,
        },
        this.t
      );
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
        : 'send-test-banner-see-results';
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
    // What was said of the last send no longer holds for other recipients.
    chips() {
      if (!this.isSending) this.forgetSent();
    },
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
    forgetSent() {
      this.sent = null;
      this.announcement = '';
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
      if (field && !field.commit()) {
        // Sent from the foot: the user is taken back to what to correct.
        field.focus();
        return;
      }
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
      this.forgetSent();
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
        // Said in the tab (board q5): the count is the server's, the
        // addresses the test reached, without their duplicates.
        .then((response) => {
          const data = (response && response.data) || {};
          const result = data.result;
          this.sent = {
            count: Array.isArray(result) ? result.length : this.recipientCount,
            at: new Date(),
            failed: Array.isArray(data.failed) ? data.failed : [],
            subject: data.subject || '',
          };
          this.$nextTick(() => {
            this.announcement = this.sentText;
          });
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
      <div v-if="banner === 'running'" class="qc-status qc-status--incomplete qc-send__status" role="status">
        <span class="qc-spinner qc-status__icon" aria-hidden="true"></span>
        <div class="qc-status__body">
          <p class="qc-status__title">{{ status === 'running' ? t('Running checks…') : t('Checking links and images…') }}</p>
        </div>
      </div>
      <!-- The checks tab's own card, said the same way: its text already says
           that nothing keeps the user from sending a test. -->
      <div v-else-if="banner === 'results' && card" class="qc-status qc-send__status" :class="'qc-status--' + card.kind">
        <span :class="['lucide', card.icon, 'qc-status__icon']" aria-hidden="true"></span>
        <div class="qc-status__body">
          <p class="qc-status__title">{{ card.title }}</p>
          <!-- The links follow the text, in its colour, underlined: the card
               stays as short as its sentence. -->
          <p class="qc-status__text">
            <span role="status">{{ t(card.textKey) }}<template v-if="card.kind !== 'todo'"> {{ t('send-test-banner-can-send') }}</template><template v-if="stale"> {{ t('send-test-banner-stale') }}</template></span>
            <button v-if="canRerun" type="button" class="qc-link-button qc-send__status-link" @click="$emit('run-checks')">{{ t('send-test-banner-rerun') }}</button>
            <button type="button" class="qc-link-button qc-send__status-link" @click="$emit('show-results')">{{ t(seeKey) }}</button>
          </p>
        </div>
      </div>
      <div
        v-else-if="banner === 'results'"
        class="qc-notice qc-notice--stacked"
        :class="blockingCount > 0 ? 'qc-notice--error' : issueCount > 0 ? 'qc-notice--warning' : ''"
      >
        <span class="lucide" :class="bannerIcon" aria-hidden="true"></span>
        <!-- What is said, without the buttons that follow it. -->
        <span class="qc-notice__text" role="status">{{ bannerText }}</span>
        <span class="qc-notice__actions">
          <button v-if="canRerun" type="button" class="qc-link-button" @click="$emit('run-checks')">{{ t('send-test-banner-rerun') }}</button>
          <button type="button" class="qc-link-button" @click="$emit('show-results')">{{ t(seeKey) }}</button>
        </span>
      </div>
      <div v-else-if="banner === 'idle'" class="qc-status qc-status--incomplete qc-send__status">
        <span class="lucide lucide-shield-check qc-status__icon" aria-hidden="true"></span>
        <div class="qc-status__body">
          <p class="qc-status__title" role="status">{{ t('The quality checks have not run on this version yet') }}</p>
          <p class="qc-status__text"><button type="button" class="qc-link-button qc-send__status-link qc-send__status-link--alone" @click="$emit('run-checks')">{{ t('Run quality checks') }}</button></p>
        </div>
      </div>

      <div
        v-if="sent"
        class="qc-notice qc-send__sent"
        :class="sent.failed.length ? 'qc-notice--warning' : 'qc-notice--success'"
      >
        <span class="lucide" :class="sent.failed.length ? 'lucide-triangle-alert' : 'lucide-check-circle'" aria-hidden="true"></span>
        <span class="qc-notice__text">{{ sentText }}</span>
      </div>
      <!-- Always there, emptied at each send: each answer is heard. -->
      <p class="qc-sr-only qc-send__live" role="status">{{ announcement }}</p>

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
