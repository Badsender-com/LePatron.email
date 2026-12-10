/**
 * @jest-environment jsdom
 */

'use strict';

// Copying a preview link again, from the list or from the link just created,
// through the Clipboard API or the field (share-link-harness.js puts the
// page back after each test).

jest.mock('axios', () => ({
  get: jest.fn(),
  post: jest.fn(),
  delete: jest.fn(),
}));

const axios = require('axios');
const { flush, mount, setupShareLinks } = require('./share-link-harness');

setupShareLinks();

describe('ShareLinkPanel: copying a link', () => {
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
    expect(copy.title).toBe('quality-share-copied');
    expect(copy.querySelector('.lucide-check')).not.toBeNull();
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
    expect(copy.title).toBe('quality-share-copied');
    expect(copy.querySelector('.lucide-check')).not.toBeNull();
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
});
