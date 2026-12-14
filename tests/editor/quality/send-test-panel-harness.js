'use strict';

/**
 * The « Tester l'email » tab mounted alone, for its tests
 * (send-test-panel.test.js, send-test-panel-recipients.test.js). Each test
 * file mocks axios itself, before this is required.
 */

const axios = require('axios');
const Vue = require('vue/dist/vue.common');
const {
  SendTestPanel,
} = require('../../../packages/editor/src/js/vue/components/quality-drawer/send-test-panel.js');

Vue.config.productionTip = false;
Vue.config.devtools = false;

const flush = () => new Promise((resolve) => setTimeout(resolve, 0));
const apps = [];

// The keys themselves, or a dictionary's texts.
async function mountPanel(props = {}, { metadata, strings = {} } = {}) {
  const vm = {
    t: (key, params = {}) =>
      Object.keys(params).reduce(
        (s, k) => s.replace(`__${k}__`, params[k]),
        strings[key] || key
      ),
    exportHTML: jest.fn(() => '<p>email</p>'),
    metadata: metadata || { id: 'm1', groupId: 'grp' },
    notifier: { success: jest.fn(), error: jest.fn() },
    quality: { review: jest.fn(() => null) },
  };
  const events = {};
  document.body.innerHTML = '<div id="root"></div>';
  const app = new Vue({
    data: () => ({ extra: { active: true, ...props } }),
    render(h) {
      return h(SendTestPanel, {
        props: { vm, ...this.extra },
        on: {
          'show-results': () => (events.showResults = true),
          'run-checks': () => (events.runChecks = true),
        },
      });
    },
  }).$mount('#root');
  apps.push(app);
  await flush();
  return { vm, app, el: app.$el, events, panel: app.$children[0] };
}

const submit = (el) =>
  el.querySelector('form').dispatchEvent(new Event('submit'));

// The saved lists answer, a send succeeds; every panel goes after its test.
function setupPanels() {
  beforeEach(() => {
    axios.get.mockReset();
    axios.post.mockReset();
    axios.get.mockResolvedValue({
      data: { items: [{ name: 'Marketing team', id: 'g1' }] },
    });
    axios.post.mockResolvedValue({});
  });
  afterEach(() => {
    apps.splice(0).forEach((app) => app.$destroy());
  });
}

module.exports = { flush, mountPanel, submit, setupPanels };
