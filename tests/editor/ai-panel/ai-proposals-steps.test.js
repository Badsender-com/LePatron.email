/**
 * @jest-environment jsdom
 */
'use strict';

/**
 * The steps of a "proposals" action as the user sees them: the facts read
 * with each proposal, what is said when a request brings nothing new, and
 * what is announced to screen readers (ADR 0010, ADR 0016).
 */

const Vue = require('vue/dist/vue.common');
const en = require('../../../public/lang/badsender-en.js');
const {
  AiProposalsSteps,
} = require('../../../packages/editor/src/js/vue/components/ai-panel/ai-proposals-steps');
const {
  createActionSession,
} = require('../../../packages/editor/src/js/ext/ai-panel/action-session');
const {
  definitionOf,
} = require('../../../packages/editor/src/js/ext/ai-panel/actions');
const ko = require('knockout');
const {
  createAiPanel,
} = require('../../../packages/editor/src/js/ext/ai-panel/ai-panel-controller');
const {
  AiPanel,
} = require('../../../packages/editor/src/js/vue/components/ai-panel/ai-panel');

Vue.config.productionTip = false;
Vue.config.devtools = false;

const t = (key, params = {}) =>
  Object.entries(params).reduce(
    (text, [name, value]) => text.split(`__${name}__`).join(value),
    en[key] === undefined ? key : en[key]
  );

function fakeEditor() {
  return {
    mailingId: 'm1',
    emailCopy: () => [{ role: 'title', text: 'Les soldes commencent' }],
    canApplySubject: true,
    canApplyPreheader: true,
    getSubject: () => 'Objet',
    knownSubject: () => 'Objet',
    rememberSubject: () => {},
    setSubject: () => {},
    getPreheader: () => '',
    setPreheader: () => {},
    startMultiple: () => {},
    stopMultiple: () => {},
  };
}

const preheader = (text, facts) => ({
  text,
  angle: 'Angle',
  facts: { length: text.length, long: false, tooLong: false, ...facts },
});

const answer = (proposals, counts = {}) => ({
  proposals,
  dropped: 0,
  repeated: 0,
  ...counts,
});

describe('ai panel: the steps of a proposals action, rendered', () => {
  let api;
  let steps;
  let announced;

  function mount() {
    const session = createActionSession({
      action: 'generate-preheader',
      api,
      editor: fakeEditor(),
    });
    // As the panel does, holding the session in its reactive data.
    Vue.observable(session.state);
    announced = [];
    steps = new AiProposalsSteps({
      propsData: {
        vm: { t },
        session,
        action: { canApply: true },
        labelsOf: (id) => definitionOf(id).labels,
      },
    }).$mount();
    document.body.appendChild(steps.$el);
    steps.$on('announce', (message) => announced.push(message));
    return steps;
  }

  const text = () => steps.$el.textContent;
  // The main buttons are the panel's foot (ADR 0020, board a3).
  const footButton = (label) =>
    steps.footerButtons.find((element) => element.label === label);

  beforeEach(() => {
    api = { generate: jest.fn() };
  });

  afterEach(() => {
    if (steps) steps.$destroy();
    steps = null;
    if (panelApp) panelApp.$destroy();
    panelApp = null;
    document.body.innerHTML = '';
  });

  // The whole panel, its foot included (ADR 0020), on the preheader action.
  let panelApp;
  function mountPanel() {
    document.body.innerHTML =
      '<div id="toolai"><div id="ai-panel"></div></div>';
    const panel = createAiPanel({
      ko,
      editor: {
        ...fakeEditor(),
        context: () => ({
          textGeneration: true,
          skills: ['redaction.objet', 'redaction.pre-header'],
          hasSubject: true,
          hasSubjectField: true,
          hasPreheaderField: true,
        }),
      },
      api,
      isOpen: ko.observable(true),
      selection: ko.observable(null),
    });
    const vm = {
      t,
      showAi: ko.observable(true),
      rightPanel: { hide: () => {} },
    };
    panelApp = new Vue({
      render: (h) => h(AiPanel, { props: { vm, panel } }),
    }).$mount('#ai-panel');
    panel.openAction('generate-preheader');
    return panelApp.$el;
  }
  const settle = async () => {
    await new Promise((resolve) => setTimeout(resolve));
    await Vue.nextTick();
  };
  const footOf = (root, label) =>
    [...root.querySelectorAll('.right-panel-shell__footer button')].find(
      (element) => element.textContent.trim() === label
    );
  const liveRegion = (root) => root.querySelector('[aria-live]');

  // The preheader follows the subject only where the registry offers it: its
  // skill may not run for the company while the subject's does.
  describe('the action that follows', () => {
    async function applySubject(action) {
      const session = createActionSession({
        action: 'generate-subject',
        api,
        editor: fakeEditor(),
      });
      Vue.observable(session.state);
      steps = new AiProposalsSteps({
        propsData: {
          vm: { t },
          session,
          action,
          labelsOf: (id) => definitionOf(id).labels,
        },
      }).$mount();
      api.generate.mockResolvedValue(answer([preheader('Les soldes')]));
      await session.request({});
      session.select(0);
      session.apply();
      await Vue.nextTick();
    }
    const continueLabel = en['ai-panel-next-preheader'];

    it('is offered once the subject is applied, when the registry offers it', async () => {
      await applySubject({ canApply: true, next: 'generate-preheader' });
      expect(footButton(continueLabel)).toBeTruthy();
    });

    it('is not offered when the registry does not', async () => {
      await applySubject({ canApply: true });
      expect(text()).toContain(en['text-generation-applied']);
      expect(footButton(continueLabel)).toBeUndefined();
    });
  });

  it('shows the current subject above the instruction (board a3)', async () => {
    const session = createActionSession({
      action: 'generate-subject',
      api,
      editor: fakeEditor(),
    });
    Vue.observable(session.state);
    steps = new AiProposalsSteps({
      propsData: {
        vm: { t },
        session,
        action: { canApply: true },
        labelsOf: (id) => definitionOf(id).labels,
      },
    }).$mount();
    const current = steps.$el.querySelector('.ai-panel__current');
    expect(current.previousElementSibling.textContent).toBe(
      en['ai-panel-current-subject']
    );
    expect(current.textContent).toBe('Objet');
    expect(
      current.compareDocumentPosition(steps.$refs.brief) &
        Node.DOCUMENT_POSITION_FOLLOWING
    ).toBeTruthy();
  });

  it('says the field is empty in its place, while it holds nothing (board a3)', async () => {
    const session = createActionSession({
      action: 'generate-preheader',
      api,
      editor: fakeEditor(),
    });
    Vue.observable(session.state);
    steps = new AiProposalsSteps({
      propsData: {
        vm: { t },
        session,
        action: { canApply: true },
        labelsOf: (id) => definitionOf(id).labels,
      },
    }).$mount();
    const current = steps.$el.querySelector('.ai-panel__current');
    expect(current.classList).toContain('ai-panel__current--empty');
    expect(current.textContent).toBe(en['ai-panel-current-preheader-empty']);
  });

  describe('the facts of a preheader', () => {
    it('says "long" past the recommended length, as quality control will', async () => {
      api.generate.mockResolvedValue(
        answer([preheader('x'.repeat(120), { long: true })])
      );
      mount();
      await steps.generate();
      await Vue.nextTick();
      expect(text()).toContain(en['text-generation-long']);
      expect(text()).not.toContain(en['text-generation-too-long']);
    });

    it('says "too long", and only that, past the maximum', async () => {
      api.generate.mockResolvedValue(
        answer([preheader('x'.repeat(150), { long: true, tooLong: true })])
      );
      mount();
      await steps.generate();
      await Vue.nextTick();
      expect(text()).toContain(en['text-generation-too-long']);
      expect(text()).not.toContain(en['text-generation-long']);
    });

    it('says nothing of the length within the recommended one', async () => {
      api.generate.mockResolvedValue(answer([preheader('Court')]));
      mount();
      await steps.generate();
      await Vue.nextTick();
      expect(steps.$el.querySelectorAll('.ai-panel__fact')).toHaveLength(1);
    });
  });

  // The RadioCard of the design system: the whole card is the label.
  describe('the proposals, as radio cards', () => {
    async function twoProposals() {
      api.generate.mockResolvedValue(
        answer([preheader('Les soldes'), preheader('Dernier jour')])
      );
      mount();
      await steps.generate();
      await Vue.nextTick();
      return [...steps.$el.querySelectorAll('input[type="radio"]')];
    }
    const byIds = (ids) =>
      ids
        .split(' ')
        .map((id) => document.getElementById(id).textContent)
        .join(' ');

    it('names a proposal by its text and its angle, and describes it by its facts once', async () => {
      const [radio] = await twoProposals();

      const name = byIds(radio.getAttribute('aria-labelledby'));
      const description = byIds(radio.getAttribute('aria-describedby'));
      const length = t('text-generation-length', { count: 10 });

      expect(name).toContain('Les soldes');
      expect(name).toContain('Angle');
      expect(name).not.toContain(length);
      expect(description).toContain(length);
    });

    it('picks a proposal by a click anywhere on its card', async () => {
      const radios = await twoProposals();
      const [, second] = steps.$el.querySelectorAll('.ai-panel__proposal');

      second.querySelector('.ai-panel__text').click();
      await Vue.nextTick();
      expect(steps.session.state.selectedIndex).toBe(1);
      expect(radios[1].checked).toBe(true);

      steps.$el
        .querySelectorAll('.ai-panel__proposal')[0]
        .querySelector('.ai-panel__angle')
        .click();
      await Vue.nextTick();
      expect(steps.session.state.selectedIndex).toBe(0);
    });
  });

  describe('asking for others', () => {
    it('announces the new proposals, in the singular for one, and moves the focus to them', async () => {
      api.generate.mockResolvedValue(answer([preheader('P1')]));
      mount();
      await steps.generate();
      await Vue.nextTick();
      expect(announced).toContain('1 proposal');
      expect(document.activeElement).toBe(steps.$refs.proposals);
    });

    it('says the others were all set aside, keeps the proposals shown and leaves the focus where it is', async () => {
      let answerMore;
      api.generate
        .mockResolvedValueOnce(answer([preheader('P1'), preheader('P2')]))
        .mockImplementationOnce(
          () =>
            new Promise((resolve) => {
              answerMore = resolve;
            })
        );
      const root = mountPanel();
      await settle();
      footOf(root, en['ai-panel-generate-preheader']).click();
      await settle();
      // « Proposer d'autres », drawn in the panel's foot, has the focus.
      const more = footOf(root, en['text-generation-more']);
      more.focus();
      more.click();
      await settle();
      // Waiting, it keeps the focus: it says it is unavailable, and does not
      // ask twice.
      expect(more.getAttribute('aria-disabled')).toBe('true');
      expect(more.disabled).toBe(false);
      more.click();
      expect(api.generate).toHaveBeenCalledTimes(2);
      expect(document.activeElement).toBe(more);

      answerMore(answer([], { repeated: 2, dropped: 1 }));
      await settle();

      const notice = root.querySelector('.ai-panel__nothing-new');
      expect(notice.textContent).toContain(en['text-generation-nothing-new']);
      // Above the proposals kept.
      expect(
        notice.compareDocumentPosition(
          root.querySelector('#ai-panel-proposals')
        ) & Node.DOCUMENT_POSITION_FOLLOWING
      ).toBeTruthy();
      expect(root.textContent).toContain('P1');
      expect(root.textContent).toContain(
        t('text-generation-repeated', { count: 2 })
      );
      expect(root.textContent).toContain(
        t('text-generation-dropped', { count: 1 })
      );
      expect(liveRegion(root).textContent).toBe(
        en['text-generation-nothing-new']
      );
      expect(document.activeElement).toBe(more);
    });

    it('says how many were set aside as already made, along with the new ones', async () => {
      api.generate
        .mockResolvedValueOnce(answer([preheader('P1')]))
        .mockResolvedValueOnce(answer([preheader('P2')], { repeated: 2 }));
      mount();
      await steps.generate();
      await steps.more();
      await Vue.nextTick();
      expect(text()).toContain(t('text-generation-repeated', { count: 2 }));
      expect(steps.$el.querySelector('.ai-panel__nothing-new')).toBeNull();
      expect(text()).toContain('P2');
    });

    it('says no proposal came when the first request brings none', async () => {
      api.generate.mockResolvedValue(answer([], { dropped: 3 }));
      mount();
      await steps.generate();
      await Vue.nextTick();
      expect(text()).toContain(en['text-generation-none']);
      expect(announced).toContain(en['text-generation-none']);
    });
  });
});
