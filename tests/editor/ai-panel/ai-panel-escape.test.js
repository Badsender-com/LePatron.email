/**
 * @jest-environment jsdom
 */
'use strict';

/**
 * Escape in the « Actions IA » panel (ADR 0020, amendment): in an action, it
 * steps back to the lists, from the header, the body or the foot; in a text
 * field, or while an analysis runs, it does nothing. On the lists, it goes on
 * to the right panel binding, which closes the panel.
 */

const Vue = require('vue/dist/vue.common');
const ko = require('knockout');
const {
  createAiPanel,
} = require('../../../packages/editor/src/js/ext/ai-panel/ai-panel-controller');
const {
  AiPanel,
} = require('../../../packages/editor/src/js/vue/components/ai-panel/ai-panel');

Vue.config.productionTip = false;
Vue.config.devtools = false;

const CONTEXT = {
  textGeneration: true,
  skills: ['redaction.objet', 'redaction.pre-header', 'redaction.correction'],
  hasSubject: true,
  hasSubjectField: true,
  hasPreheaderField: true,
};
const PROPOSALS = {
  proposals: [{ text: 'Les soldes commencent', angle: 'direct', facts: {} }],
};

let app;
let outer;

function mount({ generate } = {}) {
  document.body.innerHTML = '<div id="toolai"><div id="ai-panel"></div></div>';
  const panel = createAiPanel({
    ko,
    editor: {
      context: () => CONTEXT,
      mailingId: 'mailing-1',
      emailCopy: () => [{ role: 'title', text: 'Les soldes' }],
      getSubject: () => 'Les soldes',
      knownSubject: () => 'Les soldes',
      getPreheader: () => '',
    },
    api: { generate: generate || jest.fn().mockResolvedValue(PROPOSALS) },
    isOpen: ko.observable(true),
    selection: ko.observable(null),
  });
  const vm = { t: (key) => key, rightPanel: { hide: jest.fn() } };
  app = new Vue({
    render: (h) => h(AiPanel, { props: { vm, panel } }),
  }).$mount('#ai-panel');
  // The right panel binding, above the panel: it closes on what it hears.
  outer = jest.fn();
  document.body.addEventListener('keydown', outer);
  return { panel, root: app.$el };
}

afterEach(() => {
  document.body.removeEventListener('keydown', outer);
  if (app) app.$destroy();
  app = null;
  document.body.innerHTML = '';
});

const flush = async () => {
  await Promise.resolve();
  await Vue.nextTick();
};
const escape = (element) =>
  element.dispatchEvent(
    new KeyboardEvent('keydown', { key: 'Escape', bubbles: true })
  );
const lists = (root) => root.querySelector('ul.ai-panel__actions');
const footerButton = (root) =>
  root.querySelector('.right-panel-shell__footer button');

async function openAction(panel) {
  panel.openAction('generate-subject');
  await flush();
}

describe('ai panel: Escape', () => {
  it('steps back to the lists from the body of an action, the panel staying open', async () => {
    const { panel, root } = mount();
    await openAction(panel);
    escape(root.querySelector('.ai-panel__body'));
    await flush();
    expect(lists(root)).not.toBeNull();
    expect(outer).not.toHaveBeenCalled();
  });

  it('steps back to the lists from the header of an action, as from its body', async () => {
    const { panel, root } = mount();
    await openAction(panel);
    escape(root.querySelector('.right-panel-shell__back'));
    await flush();
    expect(lists(root)).not.toBeNull();
    expect(outer).not.toHaveBeenCalled();
  });

  it('steps back to the lists from the foot of an action', async () => {
    const { panel, root } = mount();
    await openAction(panel);
    escape(footerButton(root));
    await flush();
    expect(lists(root)).not.toBeNull();
    expect(outer).not.toHaveBeenCalled();
  });

  it('keeps the action, and the panel, from the instruction being typed', async () => {
    const { panel, root } = mount();
    await openAction(panel);
    escape(root.querySelector('#ai-panel-brief'));
    await flush();
    expect(lists(root)).toBeNull();
    expect(root.querySelector('#ai-panel-brief')).not.toBeNull();
    expect(outer).not.toHaveBeenCalled();
  });

  it('lets an analysis under way run, the action and the panel staying', async () => {
    let answer;
    const generate = jest.fn(
      () =>
        new Promise((resolve) => {
          answer = resolve;
        })
    );
    const { panel, root } = mount({ generate });
    await openAction(panel);
    footerButton(root).click();
    await flush();
    expect(panel.session().state.isLoading).toBe(true);
    escape(root.querySelector('#ai-panel-title'));
    await flush();
    expect(lists(root)).toBeNull();
    expect(outer).not.toHaveBeenCalled();
    answer(PROPOSALS);
    await flush();
    await flush();
    expect(root.querySelectorAll('.ai-panel__proposal')).toHaveLength(1);
  });

  it('goes on to the right panel binding on the lists, which closes the panel', async () => {
    const { root } = mount();
    await flush();
    escape(root.querySelector('.ai-panel__body'));
    expect(outer).toHaveBeenCalledTimes(1);
  });
});
