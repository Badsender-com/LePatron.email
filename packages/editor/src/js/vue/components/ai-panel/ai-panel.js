'use strict';

const Vue = require('vue/dist/vue.common');
const { definitionOf } = require('../../../ext/ai-panel/actions');
const { placeFieldIcons } = require('../../../ext/ai-panel/field-icons');
const { EMAIL, FIELD_TARGETS } = require('../../../ext/ai-panel/targets');
const { AiProposalsSteps } = require('./ai-proposals-steps');
const { AiCorrectionsSteps } = require('./ai-corrections-steps');
const { AiAnalysisSteps } = require('./ai-analysis-steps');
const { AiRephrasingSteps } = require('./ai-rephrasing-steps');
const { ROLE_LABELS } = require('./ai-corrections-state');
const template = require('./ai-panel.template');
const koMirror = require('../../mixins/ko-mirror');
const { RightPanelShell } = require('../right-panel/right-panel-shell');
const { TargetPath } = require('../right-panel/target-path');

// The component that renders the steps of each family of AI actions.
const STEPS_BY_FAMILY = {
  proposals: 'AiProposalsSteps',
  corrections: 'AiCorrectionsSteps',
  analysis: 'AiAnalysisSteps',
  rephrasing: 'AiRephrasingSteps',
};

// Where the fields that carry an AI icon live: the email settings and the
// property editors of the content tab, not the right panels beside them.
const FIELDS_ROOT_ID = 'toolcontents';
// The fields re-render in bursts: their icons are placed once the burst ends.
const ICONS_DELAY_MS = 100;

// What the controller holds, mirrored here so Vue renders it.
const MIRRORED = [
  'target',
  'actions',
  'targetActions',
  'blockTarget',
  'blockActions',
  'targetNames',
  'sessionAction',
];

// Where Escape belongs to what is being typed.
const TEXT_FIELDS =
  'textarea, input:not([type="checkbox"]):not([type="radio"]), [contenteditable]';

/**
 * The AI panel, « Actions IA » (ADR 0010). Its state and decisions are the
 * controller's (ext/ai-panel/ai-panel-controller.js): this renders the lists
 * and hands the action under way to the component of its family. Its place,
 * Escape and the focus on open and close are the right panel's
 * (ext/right-panel.js); it also places the AI icons on the fields.
 */
const AiPanel = Vue.component('AiPanel', {
  components: {
    AiProposalsSteps,
    AiCorrectionsSteps,
    AiAnalysisSteps,
    AiRephrasingSteps,
    RightPanelShell,
    TargetPath,
  },
  mixins: [koMirror],
  props: {
    vm: { type: Object, required: true },
    panel: { type: Object, required: true },
  },
  data: () => ({
    target: null,
    actions: [],
    targetActions: [],
    blockTarget: null,
    blockActions: [],
    targetNames: {},
    session: null,
    sessionAction: null,
    selectionChanged: null,
    // The level of the path picked by the user: 'email', 'block' or 'field'.
    // Null for the selection's finest.
    pickedLevel: null,
    // A new key each time another session is shown: its steps are drawn from
    // its state, a request it left under way announces nothing here.
    sessionKey: 0,
    // Said to screen readers: proposals arrived, copied, undone, the
    // selection moved.
    liveMessage: '',
    // The main buttons of the steps under way, in the panel's foot (boards
    // a3 to a5): [{ id, label, primary?, disabled? }], said by the steps.
    footer: [],
  }),
  computed: {
    // The path to the selection: the whole email, its block, its field.
    levels() {
      const { kind } = this.target;
      const names = this.targetNames || {};
      const levels = [
        {
          value: 'email',
          label: this.t('ai-panel-whole-email'),
          icon: 'lucide-mail',
        },
      ];
      if (kind === 'block' || this.blockTarget) {
        levels.push({
          value: 'block',
          label: names.block || this.t('ai-panel-selected-block'),
          icon: 'lucide-box',
        });
      }
      if (kind !== 'email' && kind !== 'block') {
        const role = kind === 'blockField' && ROLE_LABELS[names.field];
        // The subject and the preheader are fields of no block.
        const own = FIELD_TARGETS[kind] && `ai-panel-target-${kind}`;
        levels.push({
          value: 'field',
          label: this.t(role || own || 'ai-panel-selected-field'),
          icon: 'lucide-type',
        });
      }
      return levels.map((level, depth) => ({ ...level, depth }));
    },
    level() {
      const picked = this.levels.find((l) => l.value === this.pickedLevel);
      return picked ? picked.value : this.levels[this.levels.length - 1].value;
    },
    // The list of actions of the level picked, under the heading that names
    // what it is on.
    sections() {
      const { kind } = this.target;
      const names = this.targetNames || {};
      const role = kind === 'blockField' && ROLE_LABELS[names.field];
      const sections = [];
      if (kind !== 'email') {
        sections.push({
          id: 'ai-panel-target-actions',
          level: kind === 'block' ? 'block' : 'field',
          title:
            kind === 'block'
              ? 'ai-panel-selected-block'
              : 'ai-panel-selected-field',
          meta: [role && this.t(role), names.block].filter(Boolean),
          target: this.target,
          actions: this.targetActions,
          empty: 'ai-panel-no-action-yet',
        });
      }
      if (this.blockTarget) {
        sections.push({
          id: 'ai-panel-block-actions',
          level: 'block',
          empty: 'ai-panel-no-action-yet',
          title: 'ai-panel-selected-block',
          meta: [names.block].filter(Boolean),
          target: this.blockTarget,
          actions: this.blockActions,
        });
      }
      sections.push({
        id: 'ai-panel-email-actions',
        level: 'email',
        title: 'ai-panel-whole-email',
        meta: [],
        target: EMAIL,
        actions: this.actions,
      });
      return sections.filter((section) => section.level === this.level);
    },
  },
  watch: {
    // Another selection starts again from its finest level.
    target() {
      this.pickedLevel = null;
    },
  },
  created() {
    this.iconsObserver = null;
    this.iconsTimer = null;
    // Every key is the controller's: one missing is an error, never a panel
    // that silently stops following it.
    MIRRORED.forEach((name) =>
      this.mirror(this.panel[name], (value) => (this[name] = value), null, {
        name,
      })
    );
    // A selection that moves while a session is shown is said, too.
    this.mirror(
      this.panel.selectionChanged,
      (value) => (this.selectionChanged = value),
      (value) => this.announceSelection(value),
      { name: 'selectionChanged' }
    );
    // A session that changes starts its steps afresh.
    this.mirror(
      this.panel.session,
      (value) => (this.session = value),
      () => this.startSession(),
      { name: 'session' }
    );
  },
  mounted() {
    this.watchFieldIcons();
  },
  beforeDestroy() {
    if (this.iconsObserver) this.iconsObserver.disconnect();
    clearTimeout(this.iconsTimer);
  },
  methods: {
    t(key, params) {
      return this.vm.t(key, params);
    },
    // The session changed: its steps start afresh, the heading takes the focus.
    startSession() {
      this.sessionKey += 1;
      this.liveMessage = '';
      this.footer = [];
      this.focusHeading();
    },
    // Seen as it appears, said as well.
    announceSelection(changed) {
      this.liveMessage = changed ? this.t('ai-panel-selection-changed') : '';
    },
    // A button of the foot: the steps that named it carry it out.
    onFooter(id) {
      const steps = this.$refs.steps;
      if (steps && typeof steps.onFooter === 'function') steps.onFooter(id);
    },
    // Escape in an action, from its header, body or foot, steps back to the
    // list; on the list, it closes the panel (the right panel binding). In a
    // text field it would throw away what is being typed, and while an
    // analysis runs it would stop it: there it does nothing (ADR 0020).
    onEscape(event) {
      if (!this.session || event.defaultPrevented) return;
      event.stopPropagation();
      if (event.target.closest(TEXT_FIELDS)) return;
      if (this.session.state && this.session.state.isLoading) return;
      this.showList();
    },
    // Ctrl+Z from the foot undoes as it does from the steps.
    onFooterKey(event) {
      const steps = this.$refs.steps;
      if (steps && typeof steps.onKeydown === 'function') steps.onKeydown(event);
    },
    labelsOf(id) {
      return definitionOf(id).labels;
    },
    // The name an action takes on its target: « Corriger ce champ », « ce
    // bloc », « tout l'email » (board a2).
    nameOf(id, target) {
      const { labels } = definitionOf(id);
      const kind = target && target.kind;
      return this.t((labels.byKind && labels.byKind[kind]) || labels.name);
    },
    // What an action does there; only copied, when it cannot write. A
    // block's correction counts the text fields it reads (board a2).
    descriptionOf(item, target) {
      // Only a proposal the email has no field for is copy-only: an analysis
      // writes nothing and describes no canApply.
      if (item.canApply === false) return this.t('ai-panel-copy-only');
      const { labels } = definitionOf(item.id);
      const { kind } = target;
      const counted =
        labels.describeCountByKind && labels.describeCountByKind[kind];
      const count = this.targetNames && this.targetNames.textFields;
      if (counted && count > 0) {
        return this.t(count === 1 ? `${counted}-one` : counted, { count });
      }
      const key =
        (labels.describeByKind && labels.describeByKind[kind]) ||
        labels.description;
      return key ? this.t(key) : '';
    },
    iconOf(id) {
      return definitionOf(id).icon || 'lucide-bot';
    },
    stepsOf(session) {
      return STEPS_BY_FAMILY[definitionOf(session.state.action).family];
    },
    focusHeading() {
      if (this.$refs.shell) this.$refs.shell.focusTitle();
    },
    refresh() {
      this.panel.refresh();
    },
    // Back to the list: the session ends, and its change gives the focus to
    // the title (startSession).
    showList(target) {
      this.panel.showList(target);
    },
    // The action shown again keeps its steps: the focus still goes to it.
    openAction(id, target) {
      this.panel.openAction(id, target);
      this.focusHeading();
    },
    openTarget(target) {
      this.panel.openTarget(target);
      this.focusHeading();
    },
    // Emptied first: the same message twice is said twice.
    announce(message) {
      this.liveMessage = '';
      this.$nextTick(() => {
        this.liveMessage = message;
      });
    },
    // The subject and preheader fields re-render (Vue, Knockout): the icons are
    // placed again on every change where they live, never twice; the email is
    // read once for all of them.
    watchFieldIcons() {
      const root = document.getElementById(FIELDS_ROOT_ID);
      if (!root) return;
      const place = () => {
        this.iconsTimer = null;
        placeFieldIcons(root, {
          actionsFor: this.panel.offerNow(),
          onOpen: this.openTarget,
          labelFor: (kind) => this.t(FIELD_TARGETS[kind].labelKey),
        });
      };
      this.iconsObserver = new MutationObserver(() => {
        if (!this.iconsTimer) {
          this.iconsTimer = setTimeout(place, ICONS_DELAY_MS);
        }
      });
      this.iconsObserver.observe(root, { childList: true, subtree: true });
      place();
    },
  },
  template,
});

module.exports = { AiPanel };
