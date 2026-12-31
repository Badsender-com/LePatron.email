'use strict';

/**
 * What the tests of the rephrasing's steps share (epic #1926, ADR 0043): the
 * component mounted over a real session, a mocked API and an editor with its
 * undo history.
 */

const Vue = require('vue/dist/vue.common');
const { fakeEditor, withHistory } = require('./corrections-session');
const {
  createActionSession,
} = require('../../../packages/editor/src/js/ext/ai-panel/action-session');
const {
  AiRephrasingSteps,
} = require('../../../packages/editor/src/js/vue/components/ai-panel/ai-rephrasing-steps');

Vue.config.productionTip = false;
Vue.config.devtools = false;

// Each key renders as itself, with its count or figures.
const t = (key, params = {}) => [key, ...Object.values(params)].join(' ');

const version = (
  texts,
  { angle = 'Direct', newFigures = [], leftOut = [] } = {}
) => ({
  angle,
  fields: Object.entries(texts).map(([path, text]) => ({
    path,
    text,
    newFigures,
  })),
  leftOut,
});

const settle = () => new Promise((resolve) => setTimeout(resolve));

function mountSteps(target, { change = () => {} } = {}) {
  const api = { generate: jest.fn() };
  let session = null;
  const editor = withHistory(fakeEditor(), () => session && session.refresh());
  editor.emailCopy = () => [];
  editor.canDuplicateBlock = () => false;
  change(editor);
  session = createActionSession({
    action: 'rephrase-text',
    target,
    api,
    editor,
  });
  // As the panel does, holding the session in its reactive data.
  Vue.observable(session.state);
  const steps = new AiRephrasingSteps({ propsData: { vm: { t }, session } });
  const announced = [];
  steps.$on('announce', (message) => announced.push(message));
  steps.$mount();
  document.body.appendChild(steps.$el);
  const one = (selector) => steps.$el.querySelector(selector);
  return {
    api,
    editor,
    session,
    steps,
    announced,
    one,
    all: (selector) => Array.from(steps.$el.querySelectorAll(selector)),
    text: () => steps.$el.textContent,
    footer: () =>
      steps.footerButtons.map(({ id, disabled }) =>
        disabled ? `${id} (off)` : id
      ),
    async press(id) {
      steps.onFooter(id);
      await settle();
    },
    async pick(selector) {
      one(selector).click();
      await settle();
    },
    async write(selector, value) {
      const field = one(selector);
      field.value = value;
      field.dispatchEvent(new Event('input'));
      await settle();
    },
    unmount() {
      steps.$destroy();
      document.body.innerHTML = '';
    },
  };
}

module.exports = { mountSteps, version, settle };
