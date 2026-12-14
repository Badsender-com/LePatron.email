/**
 * @jest-environment jsdom
 */

'use strict';

// « Lien d'aperçu » in the quality drawer: the active links, those that
// expire while the tab is shown, creating and turning links off. Copying is
// in share-link-copy.test.js.

jest.mock('axios', () => ({
  get: jest.fn(),
  post: jest.fn(),
  delete: jest.fn(),
}));

jest.mock('../../../packages/editor/src/js/ext/confirm-dialog', () => ({
  confirmDialog: jest.fn(() => Promise.resolve(true)),
}));
const {
  confirmDialog,
} = require('../../../packages/editor/src/js/ext/confirm-dialog');
const axios = require('axios');
const Vue = require('vue/dist/vue.common');
const {
  URL,
  flush,
  settleByPromises,
  mount,
  setupShareLinks,
} = require('./share-link-harness');

const fr = require('../../../public/lang/badsender-fr.js');
const en = require('../../../public/lang/badsender-en.js');

setupShareLinks();
// The harness resets every mock before a test: the dialog agrees again.
beforeEach(() => confirmDialog.mockResolvedValue(true));

describe('ShareLinkPanel', () => {
  it('lists the active links, without any address', async () => {
    const { el } = await mount();
    expect(axios.get).toHaveBeenCalledWith(URL);
    expect(el.querySelectorAll('.qc-share__item')).toHaveLength(1);
    // Title and description, then who made the link (where someone did); the
    // sentence stays for the buttons' names (screen readers).
    const meta = el.querySelector('.qc-share__item .qc-share__meta');
    expect([...meta.children].map((line) => line.textContent)).toEqual([
      'quality-share-line-created',
      'quality-share-line-until',
    ]);
    expect(el.querySelector('.qc-share__item .qc-share__by').textContent).toBe(
      'quality-share-line-by'
    );
    expect(
      el
        .querySelector('.qc-share__item button:last-of-type')
        .getAttribute('aria-label')
    ).toMatch(/^Turn off the link: Created /);
    expect(el.querySelector('.qc-share__created')).toBeNull();
  });

  it('moves a link out of the active ones once it expires, the tab shown', async () => {
    // Date and the half-minute clock are fake: flushed by promises alone.
    jest.useFakeTimers('modern');
    jest.setSystemTime(new Date('2030-01-01T12:00:00Z'));
    axios.get.mockResolvedValue({
      data: {
        items: [
          {
            id: 'l1',
            createdBy: 'Ana',
            createdAt: '2029-12-25T12:00:00Z',
            expiresAt: '2030-01-01T12:00:20Z',
            url: 'https://app.test/share/old',
          },
        ],
      },
    });
    const { el } = await mount(URL, true, { settle: settleByPromises });
    const active = () => el.querySelector('[aria-label="Active links"]');
    expect(active().querySelectorAll('.qc-share__item')).toHaveLength(1);

    jest.advanceTimersByTime(30000);
    await settleByPromises();
    expect(active()).toBeNull();
    const item = el.querySelector(
      '[aria-label="quality-share-expired-links"] .qc-share__item'
    );
    expect(item.classList.contains('qc-share__item--expired')).toBe(true);
    // Who made it is still said: « Créé le … par Ana, expiré depuis le … ».
    expect(item.textContent).toMatch(/quality-share-expired-by/);
    expect(item.querySelectorAll('button')).toHaveLength(0);
    expect(el.querySelector('#qc-share-definitive')).toBeNull();
  });

  it('says who made an expired link, in both languages', () => {
    expect(fr['quality-share-expired-by']).toMatch(/par __name__/);
    expect(en['quality-share-expired-by']).toMatch(/by __name__/);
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

  it('asks before turning a link off, and keeps it when told no', async () => {
    axios.get.mockResolvedValue({
      data: {
        items: [
          {
            id: 'l1',
            createdAt: '2099-09-29T15:20:00Z',
            expiresAt: '2099-10-06T00:00:00Z',
          },
        ],
      },
    });
    confirmDialog.mockResolvedValueOnce(false);
    const { el } = await mount();
    el.querySelector('.qc-share__item .qc-icon-button--danger').click();
    await flush();
    expect(confirmDialog).toHaveBeenCalledWith(
      'quality-share-turn-off-confirm',
      expect.any(Object)
    );
    expect(axios.delete).not.toHaveBeenCalled();
    expect(el.querySelectorAll('.qc-share__item')).toHaveLength(1);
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
      el.querySelector('.qc-share__item .qc-icon-button--danger').click();

    turnOff();
    await flush();
    expect(region.textContent).toBe('quality-share-revoked');

    turnOff();
    // The dialog's answer, then the region emptied.
    await Promise.resolve();
    await Promise.resolve();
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
    // The sentence is the buttons' name; the lines say the same in words.
    expect(
      el.querySelector('.qc-share__item button').getAttribute('aria-label')
    ).toMatch(/until .*\d{1,2}:\d{2}/);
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
    await flush();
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

describe('the lines of an active link', () => {
  it.each([
    ['fr', fr],
    ['en', en],
  ])('are said in %s, with their dates and name', (_lang, lang) => {
    expect(lang['quality-share-line-created']).toContain('__created__');
    expect(lang['quality-share-line-by']).toContain('__name__');
    expect(lang['quality-share-line-until']).toContain('__date__');
  });
});
