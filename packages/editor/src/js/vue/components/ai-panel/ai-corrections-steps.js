'use strict';

const Vue = require('vue/dist/vue.common');
const template = require('./ai-corrections-steps.template');
const {
  ROLE_LABELS,
  STATUS_LABELS,
  isOpen,
  isAcceptable,
  isOpenRewrite,
  countKey,
  hasRun,
  emptyOutcomeOf,
  stoppedLabelOf,
  endMessageOf,
  groupsByBlock,
  acceptEach,
} = require('./ai-corrections-state');
const {
  tallyOf,
  readSummaryOf,
  footerOf,
  summaryShown,
} = require('./corrections-summary');
const pauseCountdown = require('./ai-pause-countdown');

const STATUS_ICONS = {
  accepted: 'lucide-check',
  ignored: 'lucide-ban',
  undone: 'lucide-undo-2',
  reverted: 'lucide-undo-2',
  stale: 'lucide-triangle-alert',
  dropped: 'lucide-circle-slash',
};

const IS_MAC =
  typeof navigator !== 'undefined' &&
  /Mac|iPhone|iPad/.test(navigator.platform || '');

/**
 * The steps of a "corrections" action in the AI panel (ADR 0011): analyse the
 * target the first time the action opens, then accept or ignore each
 * correction. Shown again, an analysis made is not asked again; « Relancer
 * l'analyse » starts over, « Reprendre » goes on with the email from where it
 * stopped. A rewrite is accepted only on its own. The steps live in the
 * session (ext/ai-panel/sessions/corrections.js), what the summary and the
 * foot say in corrections-summary.js; this renders them and keeps the focus
 * and the announces. Ctrl+Z (⌘Z) in the panel undoes in the editor.
 *
 * Emits `announce` (said to screen readers), `changed` (the email changed),
 * `footer` (its main buttons, [{ id, label, primary?, disabled? }], drawn in
 * the panel's foot, which calls `onFooter(id)`) and `back` (to the list).
 */
const AiCorrectionsSteps = Vue.component('AiCorrectionsSteps', {
  mixins: [pauseCountdown],
  props: {
    vm: { type: Object, required: true },
    session: { type: Object, required: true },
    action: { type: Object, default: null },
    labelsOf: { type: Function, required: true },
  },
  data: () => ({
    STATUS_LABELS,
    STATUS_ICONS,
    ROLE_LABELS,
    undoKeys: IS_MAC ? '⌘Z' : 'Ctrl+Z',
    // The end of the analysis this component started was already said.
    endHandled: true,
    // The list shown again from the summary (« Revoir les corrections »).
    reviewing: false,
  }),
  computed: {
    state() {
      return this.session.state;
    },
    isEmail() {
      return this.state.target.kind === 'email';
    },
    // The undo hint once there is something to undo.
    // Something Ctrl+Z still acts on: an accepted correction, or one taken
    // back (from the editor or by « Annuler »), which Ctrl+Z re-applies.
    hasAccepted() {
      return this.state.corrections.some(
        (c) =>
          c.status === 'accepted' ||
          c.status === 'undone' ||
          c.status === 'reverted'
      );
    },
    // A rewrite still to answer: « Tout accepter » leaves it.
    hasRewrites() {
      return this.state.corrections.some(isOpenRewrite);
    },
    // The corrections by block on the whole email; one group otherwise.
    groups() {
      const { corrections } = this.state;
      if (!this.isEmail) return [{ blockId: null, label: null, corrections }];
      return groupsByBlock(corrections, this.session.blockLabel);
    },
    // Everything answered once the analysis is over (board a5): the summary.
    summary() {
      return summaryShown(this.state, this.reviewing);
    },
    tally() {
      return tallyOf(this.state);
    },
    // The failed blocks are named by their own card: not counted twice.
    leftAside() {
      return this.tally.unread.filter(([key]) => key !== 'ai-panel-tally-failed');
    },
    // « 8 blocs, 27 champs relus » on the whole email; the fields elsewhere.
    readSummary() {
      return readSummaryOf(this.state, this.tCount);
    },
    // The buttons of the panel's foot (boards a4, a5).
    footerButtons() {
      const { summary, t, canRestart, canResume } = this;
      return footerOf(this.state, { summary, t, canRestart, canResume });
    },
    // The text of the progress, its bar says it too: the block under way.
    progressLabel() {
      const { done, total } = this.state.progress;
      return this.t('ai-panel-correcting-blocks', {
        done: Math.min(done + 1, total),
        total,
      });
    },
    failedLabels() {
      return this.state.failedBlocks
        .map((blockId) => this.session.blockLabel(blockId))
        .join(', ');
    },
    countLabel() {
      return this.tCount(
        'ai-panel-corrections-count',
        this.state.corrections.length
      );
    },
    stoppedLabel() {
      return stoppedLabelOf(this.state, this.t);
    },
    // What an analysis that found nothing says, or null.
    emptyOutcome() {
      return emptyOutcomeOf(this.state);
    },
    canRestart() {
      return (
        !this.state.isLoading &&
        Boolean(this.state.done || this.state.error) &&
        typeof this.session.restart === 'function'
      );
    },
    canResume() {
      return (
        !this.state.isLoading &&
        Boolean(this.state.canResume) &&
        typeof this.session.resume === 'function'
      );
    },
  },
  watch: {
    footerButtons: {
      immediate: true,
      handler(buttons) {
        this.$emit('footer', buttons);
      },
    },
    // An undo reopens a correction: the summary gives way to the list, and
    // the focus goes to its head if it was on the summary, rather than to the
    // page. A Ctrl+Z in the canvas keeps the focus there. Run before the
    // steps are drawn again: the focus is still where it was.
    summary(shown, wasShown) {
      if (!wasShown || shown || this.reviewing) return;
      const active = document.activeElement;
      const inside =
        !active || active === document.body || this.$el.contains(active);
      if (inside) this.focusRef('summary');
    },
    // Run before the steps are drawn again: the focus is still where it was.
    'state.isLoading'(loading, was) {
      if (!loading && was) this.finished();
    },
  },
  mounted() {
    // Shown again: the analysis made stays as it was.
    if (!hasRun(this.state)) this.run(() => this.session.request());
  },
  methods: {
    t(key, params) {
      return this.vm.t(key, params);
    },
    tCount(key, count) {
      return this.t(countKey(key, count), { count });
    },
    isOpen,
    focusRef(...names) {
      this.$nextTick(() => {
        const found = names
          .map((name) => this.$refs[name])
          .map((ref) => (Array.isArray(ref) ? ref[0] : ref))
          .find(Boolean);
        if (found) found.focus();
      });
    },
    // After answering a correction: the next one still open, or the summary.
    focusNext(after) {
      const list = this.state.corrections;
      const from = list.indexOf(after);
      const next =
        list.slice(from + 1).find(isOpen) || list.slice(0, from).find(isOpen);
      // While the analysis runs, the progress holds it.
      if (next) this.focusRef(`accept-${next.id}`);
      else this.focusRef('summary', 'status');
    },
    // The focus is on what disappears at the end: « Arrêter l'analyse » in
    // the panel's foot, the progress, or nowhere since the button it was on
    // went away.
    focusOnProgress() {
      const active = document.activeElement;
      const { status } = this.$refs;
      if (!active || active === document.body) return true;
      if (active.getAttribute('data-footer-id') === 'stop') return true;
      return Boolean(status && status.contains(active));
    },
    async run(start) {
      this.endHandled = false;
      this.$emit('announce', this.t('ai-panel-correcting'));
      await start();
      // Ended within one tick, unseen by the watcher.
      if (!this.endHandled) this.finished();
    },
    // A new analysis ends on its own summary.
    restart() {
      this.reviewing = false;
      this.run(() => this.session.restart());
      this.focusRef('status');
    },
    resume() {
      this.reviewing = false;
      this.run(() => this.session.resume());
      this.focusRef('status');
    },
    // Said through the panel's live region. On the whole email, the user went
    // on working meanwhile: the focus moves only if it was on what is gone.
    finished() {
      this.endHandled = true;
      const moveFocus = !this.isEmail || this.focusOnProgress();
      if (!this.state.error) {
        this.$emit('announce', endMessageOf(this.state, this.t));
      }
      if (moveFocus) this.focusRef('summary');
    },
    // A button of the panel's foot. « Arrêter l'analyse » goes at the end:
    // the progress takes the focus, which the end moves on from there.
    onFooter(id) {
      if (id === 'stop') {
        this.session.stop();
        this.focusRef('status');
      } else if (id === 'restart') this.restart();
      else if (id === 'resume') this.resume();
      else if (id === 'accept-all') this.acceptAll();
      else if (id === 'review') {
        this.reviewing = true;
        this.focusRef('summary');
      } else if (id === 'done') this.$emit('back');
    },
    accept(correction) {
      const { accepted } = this.session.accept(correction.id);
      this.$emit('announce', this.t(STATUS_LABELS[correction.status]));
      if (accepted) this.$emit('changed');
      this.focusNext(correction);
    },
    // The session accepts every open correction as one step of the undo; with
    // a rewrite among them, the others are accepted one by one.
    acceptAmong(corrections, acceptAllOfSession) {
      if (!corrections.some(isOpenRewrite)) return acceptAllOfSession();
      return acceptEach(this.session, corrections.filter(isAcceptable));
    },
    sayAccepted({ accepted, stale }, among) {
      const said = [this.tCount('ai-panel-corrections-accepted', accepted)];
      if (stale) said.push(this.tCount('ai-panel-corrections-stale', stale));
      const rewrites = among.filter(isOpenRewrite).length;
      if (rewrites) said.push(this.tCount('ai-panel-rewrites-left', rewrites));
      this.$emit('announce', said.join(' '));
      if (accepted) this.$emit('changed');
    },
    acceptAll() {
      const all = this.state.corrections;
      this.sayAccepted(
        this.acceptAmong(all, () => this.session.acceptAll()),
        all
      );
      this.focusRef('summary', 'status');
    },
    // « Annuler » (board a4): the session writes the inverse correction as a
    // new step of the editor's undo. The focus stays on the card: on
    // « Accepter », back on it, or on « Annuler » when the text changed.
    undoCorrection(correction) {
      const { reverted } = this.session.revert(correction.id);
      this.$emit(
        'announce',
        this.t(
          reverted
            ? STATUS_LABELS[correction.status]
            : 'ai-panel-correction-undo-stale'
        )
      );
      if (reverted) this.$emit('changed');
      this.focusRef(reverted ? `accept-${correction.id}` : `undo-${correction.id}`);
    },
    // « ai-panel-tally-accepted » takes the icon of an accepted card.
    tallyIcon(key) {
      return STATUS_ICONS[key.replace('ai-panel-tally-', '')];
    },
    canGoTo(group) {
      return Boolean(group.label && this.session.canGoToBlock(group.blockId));
    },
    goToBlock(blockId) {
      this.session.goToBlock(blockId);
    },
    ignore(correction) {
      this.session.ignore(correction.id);
      this.$emit('announce', this.t('ai-panel-correction-ignored'));
      this.focusNext(correction);
    },
    // The editor's undo from the panel, where the focus is after accepting.
    onKeydown(event) {
      if (!(event.ctrlKey || event.metaKey) || event.altKey) return;
      const key = event.key.toLowerCase();
      const redo = (key === 'z' && event.shiftKey) || key === 'y';
      if (key !== 'z' && !redo) return;
      const field = event.target.closest('input, textarea, [contenteditable]');
      if (field) return;
      event.preventDefault();
      if (redo) this.session.redo();
      else this.session.undo();
    },
  },
  template,
});

module.exports = { AiCorrectionsSteps };
