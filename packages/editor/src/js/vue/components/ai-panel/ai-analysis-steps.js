'use strict';

const Vue = require('vue/dist/vue.common');
const template = require('./ai-analysis-steps.template');

// A neutral pictogram per restitution: never a mailbox's logo (ADR 0042).
const RESTITUTION_ICONS = Object.freeze({
  'apple-mail-list': 'lucide-inbox',
  'apple-mail-open': 'lucide-mail-open',
  gmail: 'lucide-mail',
  outlook: 'lucide-message-circle',
});

/**
 * The steps of an "analysis" action in the AI panel (ADR 0042): run, read the
 * result, run again. Nothing to pick, nothing to apply. The steps themselves
 * live in the session (ext/ai-panel/sessions/analysis.js); this renders them.
 *
 * Emits `announce` (said to screen readers) and `footer` (its main buttons,
 * [{ id, label, primary?, disabled? }], drawn in the panel's foot, which
 * calls `onFooter(id)`).
 */
const AiAnalysisSteps = Vue.component('AiAnalysisSteps', {
  props: {
    vm: { type: Object, required: true },
    session: { type: Object, required: true },
    action: { type: Object, default: null },
    labelsOf: { type: Function, required: true },
  },
  computed: {
    state() {
      return this.session.state;
    },
    labels() {
      return this.labelsOf(this.state.action);
    },
    result() {
      return this.state.result;
    },
    // The restitutions, in the order the server gives the simulations.
    restitutions() {
      return (this.result ? this.result.simulations : []).map(
        (simulation) => simulation.restitution
      );
    },
    atRiskCount() {
      return this.result && this.result.factsAtRisk
        ? this.result.factsAtRisk.length
        : 0;
    },
    // The main buttons, in the panel's foot: run, or run again once read.
    // None while it runs: one request at a time.
    footerButtons() {
      if (this.state.isLoading) return [];
      return [
        this.result
          ? { id: 'run-again', label: this.t(this.labels.runAgain), primary: true }
          : { id: 'run', label: this.t(this.labels.run), primary: true },
      ];
    },
  },
  watch: {
    footerButtons: {
      immediate: true,
      handler(buttons) {
        this.$emit('footer', buttons);
      },
    },
  },
  methods: {
    t(key, params) {
      return this.vm.t(key, params);
    },
    // The email changed: the session reads it again (the panel calls this).
    refresh() {
      this.session.refresh();
    },
    iconOf(restitution) {
      return RESTITUTION_ICONS[restitution] || 'lucide-mail';
    },
    isKept(keyFact, restitution) {
      return keyFact.keptIn.includes(restitution);
    },
    // The count above the summaries leads to the advice.
    goToFacts() {
      const facts = this.$refs.facts;
      if (!facts) return;
      if (typeof facts.scrollIntoView === 'function') {
        facts.scrollIntoView({ block: 'start' });
      }
      facts.focus();
    },
    onFooter(id) {
      if (!this.footerButtons.some((button) => button.id === id)) return;
      this.run();
    },
    async run() {
      this.$emit('announce', this.t(this.labels.running));
      await this.session.request();
      // The error is an alert of its own: the running message is taken back.
      if (this.state.error) {
        this.$emit('announce', '');
        return;
      }
      this.$emit('announce', this.t(this.labels.done));
      // The result replaces the button the user pressed: the focus goes to it.
      this.$nextTick(() => {
        if (this.$refs.result) this.$refs.result.focus();
      });
    },
  },
  template,
});

module.exports = { AiAnalysisSteps };
