/**
 * @jest-environment jsdom
 */

'use strict';

jest.mock('axios', () => ({
  get: jest.fn(),
  post: jest.fn(),
  delete: jest.fn(),
}));

const axios = require('axios');
const Vue = require('vue/dist/vue.common');
const {
  ShareLinkPanel,
} = require('../../../packages/editor/src/js/vue/components/quality-drawer/share-link-panel.js');

Vue.config.productionTip = false;
Vue.config.devtools = false;

const URL = '/api/mailings/m1/share-links';
const flush = () => new Promise((resolve) => setTimeout(resolve, 0));

// What the copy tests set on the page, put back after each one: a Clipboard
// API left from a test, its mock emptied by resetAllMocks, made the next copy
// call `undefined.then` (seen in the CI on 30/10/2026).
const originalExecCommand = document.execCommand;
let app = null;

async function mount(url = URL, active = true) {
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
  await flush();
  return { vm, el: app.$el };
}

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
});

describe('ShareLinkPanel', () => {
  it('lists the active links, without any address', async () => {
    const { el } = await mount();
    expect(axios.get).toHaveBeenCalledWith(URL);
    expect(el.querySelectorAll('.qc-share__item')).toHaveLength(1);
    expect(el.textContent).toMatch(/Created .+ by Ana, until/);
    expect(
      el
        .querySelector('.qc-share__item button:last-of-type')
        .getAttribute('aria-label')
    ).toMatch(/^Turn off the link: Created /);
    expect(el.querySelector('.qc-share__created')).toBeNull();
  });

  it('says a link expired while the tab was shown, with nothing left to do with it', async () => {
    axios.get.mockResolvedValue({
      data: {
        items: [
          {
            id: 'l1',
            createdBy: 'Ana',
            createdAt: '2020-01-01T00:00:00Z',
            expiresAt: '2020-01-08T00:00:00Z',
            url: 'https://app.test/share/old',
          },
        ],
      },
    });
    const { el } = await mount();
    const item = el.querySelector('.qc-share__item');
    expect(item.classList.contains('qc-share__item--expired')).toBe(true);
    expect(item.textContent).toMatch(/quality-share-expired/);
    expect(item.querySelectorAll('button')).toHaveLength(0);
  });

  it('creates a link for the chosen time and shows its address once', async () => {
    axios.post.mockResolvedValue({
      data: {
        id: 'l2',
        url: 'https://app.test/share/abc',
        expiresAt: '2099-09-30T00:00:00Z',
        createdBy: 'Ana',
      },
    });
    const { el } = await mount();

    const select = el.querySelector('select');
    select.value = '30';
    select.dispatchEvent(new Event('change'));
    el.querySelector('.qc-share__create button').click();
    await flush();

    expect(axios.post).toHaveBeenCalledWith(URL, { expiresInDays: 30 });
    expect(el.querySelector('.qc-share__created input').value).toBe(
      'https://app.test/share/abc'
    );
    expect(el.querySelectorAll('.qc-share__item')).toHaveLength(2);
  });

  it('turns a link off', async () => {
    axios.delete.mockResolvedValue({});
    const { el } = await mount();
    Array.from(el.querySelectorAll('.qc-share__item button'))
      .find((b) => /^Turn off/.test(b.getAttribute('aria-label')))
      .click();
    await flush();
    expect(axios.delete).toHaveBeenCalledWith(`${URL}/l1`);
    expect(el.querySelectorAll('.qc-share__item')).toHaveLength(0);
  });

  it('says each link turned off, a second one too', async () => {
    axios.get.mockResolvedValue({
      data: {
        items: ['l1', 'l2'].map((id) => ({
          id,
          createdAt: '2099-09-29T15:20:00Z',
          expiresAt: '2099-10-06T00:00:00Z',
        })),
      },
    });
    axios.delete.mockResolvedValue({});
    const { el } = await mount();
    const region = el.querySelector('[aria-live]');
    const turnOff = () =>
      el.querySelector('.qc-share__item .qc-link-button--danger').click();

    turnOff();
    await flush();
    expect(region.textContent).toBe('quality-share-revoked');

    turnOff();
    await Vue.nextTick();
    // Emptied first: the same words, said again, are heard again.
    expect(region.textContent).toBe('');
    await flush();
    expect(region.textContent).toBe('quality-share-revoked');
  });

  it('says why a link could not be created', async () => {
    axios.post.mockRejectedValue({
      response: { data: { message: 'SHARE_LINKS_LIMIT_REACHED' } },
    });
    const { vm, el } = await mount();
    el.querySelector('.qc-share__create button').click();
    await flush();
    expect(vm.notifier.error).toHaveBeenCalledWith(
      'This email already has 5 active links: turn one off first'
    );
  });

  it('says when the list could not be loaded', async () => {
    axios.get.mockRejectedValue(new Error('500'));
    const { vm, el } = await mount();
    expect(vm.notifier.error).toHaveBeenCalledWith(
      'The links could not be loaded'
    );
    expect(el.querySelectorAll('.qc-share__item')).toHaveLength(0);
  });

  it('shows until when each link lasts, to the minute', async () => {
    const { el } = await mount();
    expect(el.querySelector('.qc-share__meta').textContent).toMatch(
      /until .*\d{1,2}:\d{2}/
    );
  });

  it('copies an active link again', async () => {
    Object.defineProperty(window, 'isSecureContext', {
      value: true,
      configurable: true,
    });
    const writeText = jest.fn(() => Promise.resolve());
    Object.defineProperty(navigator, 'clipboard', {
      value: { writeText },
      configurable: true,
    });
    const { el } = await mount();
    const copy = Array.from(
      el.querySelectorAll('.qc-share__item button')
    ).find((b) => /^Copy the link/.test(b.getAttribute('aria-label')));
    copy.click();
    await flush();
    expect(writeText).toHaveBeenCalledWith('https://app.test/share/old');
    expect(copy.textContent.trim()).toBe('quality-share-copied');
  });

  // The Clipboard API may refuse (permission, focus lost): the field is
  // selected and copied the old way before giving up.
  it('copies through the field when the Clipboard API refuses', async () => {
    Object.defineProperty(window, 'isSecureContext', {
      value: true,
      configurable: true,
    });
    Object.defineProperty(navigator, 'clipboard', {
      value: { writeText: jest.fn(() => Promise.reject(new Error('denied'))) },
      configurable: true,
    });
    document.execCommand = jest.fn(() => true);
    const { vm, el } = await mount();
    const copy = Array.from(
      el.querySelectorAll('.qc-share__item button')
    ).find((b) => /^Copy the link/.test(b.getAttribute('aria-label')));
    copy.click();
    await flush();
    expect(document.execCommand).toHaveBeenCalledWith('copy');
    expect(copy.textContent.trim()).toBe('quality-share-copied');
    expect(vm.notifier.error).not.toHaveBeenCalled();
  });

  it('gives the advice to select the link only where the link is on screen', async () => {
    Object.defineProperty(window, 'isSecureContext', {
      value: false,
      configurable: true,
    });
    // No Clipboard API at all: only the field can copy, and it refuses.
    Object.defineProperty(navigator, 'clipboard', {
      value: undefined,
      configurable: true,
    });
    document.execCommand = jest.fn(() => false);
    axios.post.mockResolvedValue({
      data: { id: 'l2', url: 'https://app.test/share/abc', copyable: true },
    });
    const { vm, el } = await mount();

    // From the list: its field is hidden, nothing to select by hand.
    Array.from(el.querySelectorAll('.qc-share__item button'))
      .find((b) => /^Copy the link/.test(b.getAttribute('aria-label')))
      .click();
    await flush();
    expect(vm.notifier.error).toHaveBeenLastCalledWith(
      'The link could not be copied'
    );

    // From the block of the link just created: the field is on screen.
    el.querySelector('.qc-share__create button').click();
    await flush();
    el.querySelector('.qc-share__created button').click();
    await flush();
    expect(vm.notifier.error).toHaveBeenLastCalledWith(
      'Copy failed: select the link and copy it'
    );
  });

  it('loads the list only once its tab is shown', async () => {
    await mount(URL, false);
    expect(axios.get).not.toHaveBeenCalled();
  });

  it('sends one request however often "Turn off" is clicked', async () => {
    let done;
    axios.delete.mockReturnValue(
      new Promise((resolve) => {
        done = resolve;
      })
    );
    const { el } = await mount();
    const button = Array.from(
      el.querySelectorAll('.qc-share__item button')
    ).find((b) => /^Turn off/.test(b.getAttribute('aria-label')));
    button.click();
    button.click();
    expect(axios.delete).toHaveBeenCalledTimes(1);
    done({});
    await flush();
  });

  it('is not shown where the server offers no links', async () => {
    const { el } = await mount(null);
    expect(el.querySelector && el.querySelector('.qc-share')).toBeFalsy();
    expect(axios.get).not.toHaveBeenCalled();
  });
});
