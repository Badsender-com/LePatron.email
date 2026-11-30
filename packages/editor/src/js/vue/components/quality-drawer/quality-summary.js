const Vue = require('vue/dist/vue.common');
const { SEVERITY_ORDER, SEVERITY_META } = require('./quality-meta');
const { formatTime } = require('./quality-items');

// The infos a ready email leaves, in the singular or the plural: the card
// and the announcement of the checks panel say them alike.
const readyInfosKey = (count) =>
  count === 1 ? 'quality-ready-infos-one' : 'quality-ready-infos';

// The head of the results: whether they still describe the email, what they
// count by severity (or that the email is ready), and how the server's checks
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
    checksTotal: { type: Number, default: 0 },
    ranAt: { type: Date, default: null },
    remoteStatus: { type: String, default: 'idle' },
    remoteError: { type: String, default: null },
    t: { type: Function, required: true },
  },
  computed: {
    // What is to deal with, never the passed ones; "not run" only when some.
    pills() {
      return SEVERITY_ORDER.filter(
        (s) => s !== 'success' && (s !== 'not-run' || this.counts[s] > 0)
      );
    },
    // A run with no check (every one turned off) has nothing to count.
    hasCounts() {
      return this.checksTotal > 0 || this.pills.some((s) => this.counts[s] > 0);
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
  created() {
    // A constant the template reads: not state.
    this.severityMeta = SEVERITY_META;
  },
  template: `
    <div class="qc-summary">
      <div v-if="status === 'stale'" class="qc-stale" role="status">
        <span class="lucide lucide-rotate-ccw" aria-hidden="true"></span>
        <span class="qc-stale__text">{{ t('The results date from before your last changes') }}</span>
        <button type="button" class="qc-button qc-button--outline qc-button--sm" @click="$emit('run')">
          <span class="lucide lucide-refresh-cw" aria-hidden="true"></span>{{ t('Re-run') }}
        </button>
      </div>

      <!-- Results of an earlier version never say the email is ready. While
           the server's checks run, only their spinner: no count yet, no
           verdict. Every check turned off: nothing counted. -->
      <div v-if="(!ready || status === 'stale') && remoteStatus !== 'running' && hasCounts" class="qc-drawer__summary">
        <span class="qc-pills">
          <span
            v-for="severity in pills"
            :key="severity"
            class="qc-pill"
            :class="['qc-pill--' + severity, { 'qc-pill--empty': !counts[severity] }]"
          >
            <span :class="['lucide', severityMeta[severity].icon]" aria-hidden="true"></span>
            <span aria-hidden="true">{{ counts[severity] }}</span>
            <span class="qc-sr-only">{{ t(severityMeta[severity].countKey, { count: counts[severity] }) }}</span>
          </span>
        </span>
        <button type="button" class="qc-link-button" @click="$emit('run')">
          <span class="lucide lucide-refresh-cw" aria-hidden="true"></span>{{ t('Re-run') }}
        </button>
      </div>
      <div v-else-if="ready && status !== 'stale'" class="qc-drawer__clean">
        <span class="qc-drawer__clean-icon" aria-hidden="true"><span class="lucide lucide-check"></span></span>
        <p class="qc-drawer__clean-title">{{ t('quality-ready-title') }}</p>
        <p class="qc-drawer__clean-text">
          {{ t(checksTotal === 1 ? 'quality-ready-text-one' : 'quality-ready-text', { count: checksTotal, when: lastRunLabel }) }}
          <template v-if="counts.info"> {{ t(readyInfosKey(counts.info), { count: counts.info }) }}</template>
        </p>
      </div>

      <p v-if="remoteStatus === 'running'" class="qc-remote">
        <span class="qc-spinner" aria-hidden="true"></span>{{ t('Checking links and images…') }}
      </p>
      <p v-if="remoteStatus === 'error'" class="qc-remote qc-remote--error" role="status">
        <span class="lucide lucide-circle-help" aria-hidden="true"></span>{{ remoteErrorText }}
      </p>
    </div>
  `,
});

module.exports = { QualitySummary, readyInfosKey };
