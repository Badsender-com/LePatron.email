'use strict';

const Vue = require('vue/dist/vue.common');
const template = require('./ai-proposals-steps.template');

/**
 * The steps of a "proposals" action in the AI panel (ADR 0010; text
 * generation, ADR 0016): the instruction, the proposals, pick, apply or copy,
 * undo. The steps themselves live in the session
 * (ext/ai-panel/sessions/proposals.js); this renders them and keeps the focus
 * where the user goes on.
 *
 * Emits `open-action` (the suggested or next action), `announce` (said to
 * screen readers), `changed` (the email changed: the panel re-reads it),
 * `back` (to the list of actions) and
 * `footer` (its main buttons, [{ id, label, primary?, disabled? }], drawn in
 * the panel's foot, which calls `onFooter(id)`).
 */
const AiProposalsSteps = Vue.component('AiProposalsSteps', {
  props: {
    vm: { type: Object, required: true },
    session: { type: Object, required: true },
    // What the action offers now: canApply, suggestFirst, next.
    action: { type: Object, default: null },
    labelsOf: { type: Function, required: true },
  },
  data: (vm) => ({
    // The user chose to go on without what the action suggests first.
    goOnAnyway: false,
    // The instruction last sent, when the user comes back to the action.
    brief: vm.session.state.brief,
    copyError: false,
    undoRefused: false,
    // The text the proposals would replace, shown above them (board a3).
    current: vm.session.current ? vm.session.current() : '',
  }),
  computed: {
    state() {
      return this.session.state;
    },
    labels() {
      return this.labelsOf(this.state.action);
    },
    // The strong suggestion to run another action first.
    urgesFirst() {
      return Boolean(
        this.action &&
          this.action.suggestFirst &&
          !this.goOnAnyway &&
          !this.state.proposals.length
      );
    },
    canApply() {
      return Boolean(this.action && this.action.canApply);
    },
    picked() {
      return this.state.proposals[this.state.selectedIndex];
    },
    appliedText() {
      const { applied } = this.state;
      return applied ? Object.values(applied)[0] : '';
    },
    // The action that follows, once this one is applied or copied, where the
    // registry offers it: not when the skill it calls does not run.
    nextAction() {
      const next = this.session.nextAction();
      return next && this.action && this.action.next === next ? next : null;
    },
    // Said when a request brought nothing new: over the proposals kept, or
    // where the first ones would have been.
    nothingNewKey() {
      return this.state.proposals.length
        ? 'text-generation-nothing-new'
        : 'text-generation-none';
    },
    // The main buttons, in the panel's foot (board a3): what to do next.
    footerButtons() {
      if (this.urgesFirst) return [];
      const next = this.nextAction && {
        id: 'next',
        label: this.t(this.labelsOf(this.nextAction).continueWith),
        primary: true,
      };
      if (this.state.applied) {
        // With nothing to chain, « Terminé » goes back to the actions.
        const done = { id: 'done', label: this.t('ai-panel-done'), primary: true };
        return [{ id: 'undo', label: this.t('ai-panel-undo') }, next || done];
      }
      if (!this.state.proposals.length) {
        return [
          {
            id: 'generate',
            label: this.t(this.labels.generate),
            primary: true,
            disabled: this.state.isLoading,
          },
        ];
      }
      const more = {
        id: 'more',
        label: this.t('text-generation-more'),
        icon: 'lucide-refresh-cw',
        disabled: this.state.isLoading,
      };
      const apply = this.canApply && {
        id: 'apply',
        label: this.t('text-generation-apply'),
        primary: true,
        disabled: !this.picked || this.state.isLoading,
      };
      return [more, apply || next].filter(Boolean);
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
    // After a step replaced what had the focus: put it where the user goes on.
    focusAfterRender(ref) {
      this.$nextTick(() => {
        const element = this.$refs[ref];
        const target = Array.isArray(element) ? element[0] : element;
        if (target) target.focus();
      });
    },
    // A button of the panel's foot. One unavailable says so and keeps the
    // focus, rather than being disabled: the user waits on it.
    onFooter(id) {
      const button = this.footerButtons.find((b) => b.id === id);
      if (!button || button.disabled) return;
      if (id === 'next') this.$emit('open-action', this.nextAction);
      else if (id === 'done') this.$emit('back');
      else if (id === 'undo') this.undo();
      else if (id === 'generate') this.generate();
      else if (id === 'more') this.more();
      else if (id === 'apply') this.apply();
    },
    goOn() {
      this.goOnAnyway = true;
      this.focusAfterRender('brief');
    },
    async ask(request) {
      this.copyError = false;
      this.undoRefused = false;
      this.$emit('announce', this.t('ai-panel-loading'));
      await request;
      if (this.state.error) return;
      // Nothing new: the focus stays on the button the user pressed, and the
      // proposals kept are not announced as new ones.
      if (this.state.nothingNew) {
        this.$emit('announce', this.t(this.nothingNewKey));
        return;
      }
      const count = this.state.proposals.length;
      this.$emit(
        'announce',
        this.t(count === 1 ? 'ai-panel-proposed-one' : 'ai-panel-proposed', {
          count,
        })
      );
      this.focusAfterRender('proposals');
    },
    generate() {
      return this.ask(this.session.request({ brief: this.brief }));
    },
    more() {
      return this.ask(this.session.requestMore({ brief: this.brief }));
    },
    apply() {
      this.session.apply();
      this.$emit('changed');
      this.focusAfterRender('applied');
    },
    undo() {
      this.undoRefused = !this.session.undo();
      this.$emit('changed');
      if (this.undoRefused) return;
      if (this.session.current) this.current = this.session.current();
      this.$emit('announce', this.t('ai-panel-undone'));
      this.focusAfterRender('picked');
    },
    async copy(index) {
      try {
        await navigator.clipboard.writeText(this.state.proposals[index].text);
        this.session.copied(index);
        this.copyError = false;
        this.$emit('announce', this.t('text-generation-copied'));
        this.$emit('changed');
      } catch (err) {
        this.copyError = true;
      }
    },
  },
  template,
});

module.exports = { AiProposalsSteps };
