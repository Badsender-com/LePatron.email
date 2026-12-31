'use strict';

const Vue = require('vue/dist/vue.common');
const {
  ORIENTATION_FAMILIES,
  MAX_INSTRUCTION_LENGTH,
  MAX_ANSWER_LENGTH,
} = require('../../../../../../shared/text-rephrasing/rephrasing-limits');
const { countKey, ROLE_LABELS } = require('./ai-corrections-state');
const { MarkedText } = require('./marked-text');
const template = require('./ai-rephrasing-steps.template');

/**
 * The steps of the rephrasing in the AI panel (ADR 0043): the orientation and
 * the instruction, the questions if any, the versions beside the current text, then the text
 * replaced, or the block duplicated with it. The steps themselves live in the session
 * (ext/ai-panel/sessions/rephrasing.js); this renders them and keeps the focus
 * where the user goes on.
 *
 * Emits `announce` (said to screen readers), `changed` (the email changed),
 * `back` (to the list of actions) and `footer` (its main buttons, drawn in the
 * panel's foot, which calls `onFooter(id)`).
 */
const AiRephrasingSteps = Vue.component('AiRephrasingSteps', {
  components: { MarkedText },
  props: {
    vm: { type: Object, required: true },
    session: { type: Object, required: true },
  },
  data: (vm) => ({
    families: ORIENTATION_FAMILIES,
    maxInstruction: MAX_INSTRUCTION_LENGTH,
    maxAnswer: MAX_ANSWER_LENGTH,
    // One per question, in their order.
    answers: vm.session.state.questions.map(() => ''),
    orientation: vm.session.state.orientation,
    instruction: vm.session.state.instruction,
    // Changing the request while versions are shown.
    isEditing: false,
    undoRefused: false,
    // What would be sent, and why nothing can be.
    current: vm.session.current(),
  }),
  computed: {
    state() {
      return this.session.state;
    },
    step() {
      if (this.state.applied) return 'applied';
      if (this.state.questions.length) return 'questions';
      if (this.state.versions.length && !this.isEditing) return 'versions';
      return 'request';
    },
    // Said before the user asks: nothing here can be sent.
    blocked() {
      return this.step === 'request' ? this.current.error : null;
    },
    canAsk() {
      return (
        !this.state.isLoading &&
        !this.current.error &&
        Boolean(this.orientation || this.instruction.trim())
      );
    },
    // A version picked, with a text at least to write.
    canApply() {
      return this.session.canApply();
    },
    isDuplicated() {
      const { applied } = this.state;
      return Boolean(applied) && applied.kind === 'duplicated';
    },
    canDuplicate() {
      return this.session.canDuplicate();
    },
    // What the versions shown answer to, in a few words.
    asked() {
      const { orientation, instruction } = this.state.shown || {};
      return [orientation && this.t(`ai-rephrase-${orientation}`), instruction]
        .filter((part) => part && part.trim())
        .join(' · ');
    },
    isBlock() {
      return this.state.target.kind === 'block';
    },
    // The one version of a block.
    blockVersion() {
      return this.isBlock ? this.state.versions[this.state.selectedIndex] : null;
    },
    // A text the user keeps as it is loses nothing.
    losesStyle() {
      const { versions, sources, unticked } = this.state;
      return versions.some(({ fields }) =>
        fields.some(
          ({ path }) => sources[path].losesStyle && !unticked.includes(path)
        )
      );
    },
    footerButtons() {
      const { isLoading, versions } = this.state;
      if (this.step === 'applied') {
        return [
          { id: 'undo', label: this.t('ai-panel-undo') },
          { id: 'done', label: this.t('ai-panel-done'), primary: true },
        ];
      }
      if (this.step === 'versions') {
        return [
          {
            id: 'more',
            label: this.t(
              this.isBlock ? 'ai-panel-correction-restart' : 'text-generation-more'
            ),
            icon: 'lucide-refresh-cw',
            disabled: isLoading,
          },
          this.canDuplicate && {
            id: 'duplicate',
            label: this.t('ai-rephrase-duplicate'),
            disabled: isLoading || !this.canApply,
          },
          {
            id: 'replace',
            label: this.t('ai-rephrase-replace'),
            primary: true,
            disabled: isLoading || !this.canApply,
          },
        ].filter(Boolean);
      }
      if (this.step === 'questions') {
        return [
          {
            id: 'skip',
            label: this.t('ai-rephrase-skip-questions'),
            disabled: isLoading,
          },
          {
            id: 'answer',
            label: this.t('ai-rephrase-answer'),
            primary: true,
            disabled: isLoading || !this.answers.some((text) => text.trim()),
          },
        ];
      }
      return [
        versions.length && {
          id: 'review',
          label: this.t('ai-rephrase-back-to-versions'),
        },
        {
          id: 'generate',
          label: this.t('ai-rephrase-generate'),
          primary: true,
          disabled: !this.canAsk,
        },
      ].filter(Boolean);
    },
  },
  watch: {
    footerButtons: {
      immediate: true,
      handler(buttons) {
        this.$emit('footer', buttons);
      },
    },
    // Applied, or taken back, from here or by the editor's undo. A Ctrl+Z in
    // the canvas keeps the focus there. Run before the steps are drawn again:
    // the focus is still where it was.
    'state.applied'(applied) {
      const moveFocus = this.hasFocus();
      this.undoRefused = false;
      this.$emit('changed');
      if (applied) {
        if (moveFocus) this.focusAfterRender('applied');
      } else if (this.state.versions.length) {
        this.$emit('announce', this.t('ai-panel-undone'));
        if (moveFocus) this.focusAfterRender('versions');
      }
    },
  },
  methods: {
    t(key, params) {
      return this.vm.t(key, params);
    },
    tCount(key, count) {
      return this.t(countKey(key, count), { count });
    },
    // On the steps, on their buttons in the panel's foot, or nowhere since the
    // button it was on went away.
    hasFocus() {
      const active = document.activeElement;
      return (
        !active ||
        active === document.body ||
        this.$el.contains(active) ||
        active.hasAttribute('data-footer-id')
      );
    },
    roleOf(role) {
      return this.t(ROLE_LABELS[role]);
    },
    // After a step replaced what had the focus: put it where the user goes on.
    focusAfterRender(ref) {
      this.$nextTick(() => {
        const element = this.$refs[ref];
        if (element) element.focus();
      });
    },
    // A button of the panel's foot. One unavailable keeps the focus, rather
    // than being disabled: the user waits on it.
    onFooter(id) {
      const button = this.footerButtons.find((b) => b.id === id);
      if (!button || button.disabled) return;
      if (id === 'generate') this.generate();
      else if (id === 'more') this.ask(this.session.requestMore());
      else if (id === 'review') this.review();
      else if (id === 'answer') this.ask(this.session.answer(this.answers));
      else if (id === 'skip') this.ask(this.session.skipQuestions());
      else if (id === 'replace') this.apply(this.session.replace());
      else if (id === 'duplicate') this.apply(this.session.duplicate());
      else if (id === 'undo') this.undoRefused = !this.session.revert();
      else if (id === 'done') this.finish();
    },
    async ask(request) {
      this.undoRefused = false;
      this.$emit('announce', this.t('ai-panel-loading'));
      const { questions } = this.state;
      await request;
      // Said by its own alert.
      if (this.state.error) return;
      if (this.state.questions !== questions && this.step === 'questions') {
        this.answers = this.state.questions.map(() => '');
        this.$emit('announce', this.t('ai-rephrase-questions-title'));
        this.focusAfterRender('questions');
        return;
      }
      if (this.state.nothingNew) {
        this.$emit(
          'announce',
          this.t(
            this.state.versions.length
              ? 'ai-rephrase-nothing-new'
              : 'ai-rephrase-none'
          )
        );
        return;
      }
      this.isEditing = false;
      this.$emit(
        'announce',
        this.tCount('ai-rephrase-versions-count', this.state.versions.length)
      );
      this.focusAfterRender('versions');
    },
    generate() {
      return this.ask(
        this.session.request({
          orientation: this.orientation,
          instruction: this.instruction,
        })
      );
    },
    changeRequest() {
      this.current = this.session.current();
      this.session.dropQuestions();
      this.isEditing = true;
      this.focusAfterRender('request');
    },
    review() {
      this.isEditing = false;
      this.focusAfterRender('versions');
    },
    // Not written: the text changed since, which the panel says.
    apply(done) {
      if (!done) this.focusAfterRender('stale');
    },
    finish() {
      this.session.restart();
      this.$emit('back');
    },
    // The editor's undo from the panel, where the focus is after applying.
    onKeydown(event) {
      if (!(event.ctrlKey || event.metaKey) || event.altKey) return;
      const key = event.key.toLowerCase();
      const redo = (key === 'z' && event.shiftKey) || key === 'y';
      if (key !== 'z' && !redo) return;
      if (event.target.closest('textarea, [contenteditable]')) return;
      event.preventDefault();
      if (redo) this.session.redo();
      else this.session.undo();
    },
  },
  template,
});

module.exports = { AiRephrasingSteps };
