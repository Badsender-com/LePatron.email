'use strict';

/**
 * The « Lien d'aperçu » section mounted alone, for its tests
 * (share-link-panel.test.js, share-link-copy.test.js). Each test file mocks
 * axios itself, before this is required.
 */

const axios = require('axios');
const Vue = require('vue/dist/vue.common');
const {
  ShareLinkPanel,
} = require('../../../packages/editor/src/js/vue/components/quality-drawer/share-link-panel.js');

Vue.config.productionTip = false;
Vue.config.devtools = false;

const URL = '/api/mailings/m1/share-links';
const flush = () => new Promise((resolve) => setTimeout(resolve, 0));
// Under fake timers, where setTimeout waits: the API's promises and Vue's
// ticks only.
const settleByPromises = async () => {
  for (let i = 0; i < 10; i += 1) await Promise.resolve();
};

// What the copy tests set on the page, put back after each one: a Clipboard
// API left from a test, its mock emptied by resetAllMocks, made the next copy
// call `undefined.then` (seen in the CI on 30/10/2026).
const originalExecCommand = document.execCommand;
let app = null;

async function mount(url = URL, active = true, { settle = flush } = {}) {
  const vm = {
    t: (key, params = {}) =>
      Object.keys(params).reduce(
        (text, name) => text.replace(`__${name}__`, params[name]),
        key
      ),
    notifier: { error: jest.fn() },
    // The limit comes with the address, from the server.
    metadata: { url: { shareLinks: url }, shareLinks: { maxActive: 5 } },
  };
  document.body.innerHTML = '<div id="root"></div>';
  app = new Vue({
    render: (h) => h(ShareLinkPanel, { props: { vm, active } }),
  }).$mount('#root');
  await settle();
  return { vm, el: app.$el };
}

function setupShareLinks() {
  beforeEach(() => {
    jest.resetAllMocks();
    axios.get.mockResolvedValue({
      data: {
        items: [
          {
            id: 'l1',
            createdBy: 'Ana',
            createdAt: '2099-09-29T15:20:00Z',
            expiresAt: '2099-10-06T00:00:00Z',
            url: 'https://app.test/share/old',
          },
        ],
      },
    });
  });

  afterEach(() => {
    if (app) app.$destroy();
    app = null;
    document.body.innerHTML = '';
    delete window.isSecureContext;
    delete navigator.clipboard;
    document.execCommand = originalExecCommand;
    jest.useRealTimers();
  });
}

module.exports = { URL, flush, settleByPromises, mount, setupShareLinks };
