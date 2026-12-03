const Vue = require('vue/dist/vue.common');
const { formatTime } = require('./quality-items');
const { statusCardOf } = require('./quality-verdict');

// The infos a ready email leaves, in the singular or the plural: the card
// and the announcement of the checks panel say them alike.
const readyInfosKey = (count) =>
  count === 1 ? 'quality-ready-infos-one' : 'quality-ready-infos';

// The head of the results: whether they still describe the email, where the
// email stands (ready, or what is left to fix), and how the server's checks
// went.
const QualitySummary = Vue.component('QualitySummary', {
  props: {
    // 'done' | 'stale' (the email changed since the run).
    status: { type: String, required: true },
    // Results by severity: { error: 2, warning: 0, … }.
    counts: { type: Object, required: true },
    // The ready rule (ADR 0020): nothing to fix, nothing left unjudged; infos
    // may be left, to read if one wishes.
    ready: { type: Boolean, default: false },
    // What is left to fix, and what of it blocks the export.
    issueCount: { type: Number, default: 0 },
    blockingCount: { type: Number, default: 0 },
    checksTotal: { type: Number, default: 0 },
    ranAt: { type: Date, default: null },
    remoteStatus: { type: String, default: 'idle' },
    remoteError: { type: String, default: null },
    t: { type: Function, required: true },
  },
  computed: {
    // Null with no verdict: every check turned off, or the server's checks
    // still awaited with nothing found.
    card() {
      return statusCardOf(
        {
          ready: this.ready,
          issueCount: this.issueCount,
          blockingCount: this.blockingCount,
          total: this.checksTotal,
          remoteStatus: this.remoteStatus,
          stale: this.status === 'stale',
        },
        this.t
      );
    },
    lastRunLabel() {
      return this.ranAt ? formatTime(this.ranAt) : '';
    },
    remoteErrorText() {
      return this.remoteError === 'too-frequent'
        ? this.t('Too many checks in a short time: try again in a few minutes')
        : this.t('The links and images could not be checked');
    },
  },
  methods: {
    readyInfosKey,
  },
  template: `
    <div class="qc-summary">
      <div v-if="status === 'stale'" class="qc-stale" role="status">
        <span class="lucide lucide-rotate-ccw" aria-hidden="true"></span>
        <!-- « Relancer » is the panel's foot. -->
        <span class="qc-stale__text">{{ t('The results date from before your last changes') }}</span>
      </div>

      <!-- Where the email stands (boards q2, q3): ready, or what is left
           to fix and what of it blocks. Results of an earlier version keep
           what they said under the banner, a ready email in the neutral
           look. Focused when a run from the foot ends (quality-drawer.js).
           Ready: the icon beside the text; else inline with the title (q2,
           q3). -->
      <div v-if="card" class="qc-status" :class="'qc-status--' + card.kind" tabindex="-1">
        <span v-if="card.kind === 'ready'" :class="['lucide', card.icon, 'qc-status__icon']" aria-hidden="true"></span>
        <div class="qc-status__body">
          <p class="qc-status__title"><span v-if="card.kind !== 'ready'" :class="['lucide', card.icon, 'qc-status__icon']" aria-hidden="true"></span>{{ card.title }}</p>
          <p class="qc-status__text">
            <template v-if="card.textKey === 'quality-ready-text'">
              {{ t(checksTotal === 1 ? 'quality-ready-text-one' : 'quality-ready-text', { count: checksTotal, when: lastRunLabel }) }}
              <template v-if="counts.info"> {{ t(readyInfosKey(counts.info), { count: counts.info }) }}</template>
            </template>
            <!-- A server check that failed says why, here alone. -->
            <template v-else-if="card.kind === 'incomplete' && remoteStatus === 'error'">{{ remoteErrorText }}</template>
            <template v-else>{{ t(card.textKey) }}</template>
          </p>
        </div>
      </div>

      <p v-if="remoteStatus === 'running'" class="qc-remote">
        <span class="qc-spinner" aria-hidden="true"></span>{{ t('Checking links and images…') }}
      </p>
      <p v-if="remoteStatus === 'error' && !(card && card.kind === 'incomplete')" class="qc-remote qc-remote--error" role="status">
        <span class="lucide lucide-circle-help" aria-hidden="true"></span>{{ remoteErrorText }}
      </p>
    </div>
  `,
});

module.exports = { QualitySummary, readyInfosKey };
