/**
 * @jest-environment jsdom
 */

'use strict';

// The « Tester l'email » tab (ADR 0020): the send, what it says of it, and
// the notice of the quality checks above it. Its recipients are in
// send-test-panel-recipients.test.js.

jest.mock('axios', () => ({
  get: jest.fn(),
  post: jest.fn(),
}));

const axios = require('axios');
const Vue = require('vue/dist/vue.common');
const {
  flush,
  mountPanel,
  submit,
  setupPanels,
} = require('./send-test-panel-harness');

const fr = require('../../../public/lang/badsender-fr.js');

setupPanels();

describe('SendTestPanel', () => {
  it('sends the email to the recipients and the saved list, spaces removed', async () => {
    const { vm, el, panel } = await mountPanel({ status: 'done' });
    panel.chips = [
      { kind: 'email', value: 'a@b.co' },
      { kind: 'email', value: 'c@d.fr' },
      { kind: 'list', label: 'Marketing team', code: 'g1' },
    ];
    await Vue.nextTick();

    submit(el);
    await flush();

    expect(axios.post).toHaveBeenCalledWith(expect.stringContaining('m1'), {
      rcpt: 'a@b.co;c@d.fr',
      html: '<p>email</p>',
      emailsGroupId: 'g1',
    });
    // Said in the tab (board q5), not by a second notice.
    expect(el.querySelector('.qc-notice--success').textContent).toContain(
      'quality-test-sent'
    );
    expect(vm.notifier.success).not.toHaveBeenCalled();
  });

  it('reviews the very HTML it sends, exported once, without opening anything', async () => {
    const { vm, el, panel } = await mountPanel({ status: 'done' });
    panel.chips = [{ kind: 'email', value: 'a@b.co' }];
    await Vue.nextTick();

    submit(el);
    await flush();

    expect(vm.exportHTML).toHaveBeenCalledTimes(1);
    expect(vm.quality.review).toHaveBeenCalledWith({
      html: '<p>email</p>',
      silent: true,
    });
    expect(axios.post.mock.calls[0][1].html).toBe('<p>email</p>');
  });

  it('sends even when the review throws', async () => {
    jest.spyOn(console, 'error').mockImplementation(() => {});
    const { vm, el, panel } = await mountPanel({ status: 'done' });
    vm.quality.review.mockImplementation(() => {
      throw new Error('boom');
    });
    panel.chips = [{ kind: 'email', value: 'a@b.co' }];
    await Vue.nextTick();

    submit(el);
    await flush();
    expect(axios.post).toHaveBeenCalledTimes(1);
    console.error.mockRestore();
  });

  it('says when the email cannot be exported, sends nothing, and lets the user try again', async () => {
    jest.spyOn(console, 'error').mockImplementation(() => {});
    const { vm, el, panel } = await mountPanel({ status: 'done' });
    vm.exportHTML.mockImplementation(() => {
      throw new Error('export failed');
    });
    panel.chips = [{ kind: 'email', value: 'a@b.co' }];
    await Vue.nextTick();

    submit(el);
    await flush();
    await Vue.nextTick();

    expect(vm.exportHTML).toHaveBeenCalledTimes(1);
    expect(axios.post).not.toHaveBeenCalled();
    expect(vm.notifier.error).toHaveBeenCalledWith('send-test-error');
    expect(panel.canSend).toBe(true);
    console.error.mockRestore();
  });

  it('says how many were sent to, as the server counts them', async () => {
    axios.post.mockResolvedValue({
      data: { result: ['a@b.co', 'x@y.co', 'z@y.co'], failed: [] },
    });
    const { el, panel } = await mountPanel({ status: 'done' });
    panel.chips = [{ kind: 'email', value: 'a@b.co' }];
    await Vue.nextTick();
    submit(el);
    await flush();
    expect(panel.sent.count).toBe(3);
  });

  it('counts only the addresses reached, and names the others', async () => {
    axios.post.mockResolvedValue({
      data: {
        result: ['a@b.co'],
        failed: ['x@y.co', 'z@y.co'],
        subject: 'Hello',
      },
    });
    const { el, panel } = await mountPanel({ status: 'done' }, { strings: fr });
    panel.chips = [{ kind: 'email', value: 'a@b.co' }];
    await Vue.nextTick();
    submit(el);
    await flush();
    await Vue.nextTick();
    const notice = el.querySelector('.qc-send__sent');
    expect(notice.textContent.trim()).toMatch(
      /^Test envoyé à 1 destinataire à \d\d:\d\d\. Objet : « Hello »\. 2 adresses n'ont pas pu recevoir le test : x@y\.co, z@y\.co\.$/
    );
    expect(notice.classList.contains('qc-notice--warning')).toBe(true);
  });

  it('names one address it could not reach in the singular', async () => {
    axios.post.mockResolvedValue({
      data: { result: ['a@b.co', 'c@d.fr'], failed: ['x@y.co'] },
    });
    const { el, panel } = await mountPanel({ status: 'done' });
    panel.chips = [{ kind: 'email', value: 'a@b.co' }];
    await Vue.nextTick();
    submit(el);
    await flush();
    expect(panel.sentText).toContain('quality-test-failed-one');
  });

  it('says the subject the test was sent with (board q5)', async () => {
    axios.post.mockResolvedValue({
      data: { result: ['a@b.co'], failed: [], subject: 'Winter nights' },
    });
    const { el, panel } = await mountPanel({ status: 'done' }, { strings: fr });
    panel.chips = [{ kind: 'email', value: 'a@b.co' }];
    await Vue.nextTick();
    submit(el);
    await flush();
    expect(panel.sentText).toContain('Objet : « Winter nights ».');
    expect(el.querySelector('.qc-send__sent').className).toContain(
      'qc-notice--success'
    );
  });

  it('announces each send, an identical second one too', async () => {
    axios.post.mockResolvedValue({ data: { result: ['a@b.co'], failed: [] } });
    const { el, panel } = await mountPanel({ status: 'done' });
    const region = el.querySelector('.qc-send__live');
    expect(region.getAttribute('role')).toBe('status');
    panel.chips = [{ kind: 'email', value: 'a@b.co' }];
    await Vue.nextTick();
    submit(el);
    await flush();
    await Vue.nextTick();
    expect(region.textContent).toContain('quality-test-sent-one');

    let answer;
    axios.post.mockImplementation(
      () =>
        new Promise((resolve) => {
          answer = resolve;
        })
    );
    submit(el);
    await Vue.nextTick();
    // The same region, emptied while sending: the next words are new.
    expect(el.querySelector('.qc-send__live')).toBe(region);
    expect(region.textContent.trim()).toBe('');
    expect(el.querySelector('.qc-send__sent')).toBeNull();
    answer({ data: { result: ['a@b.co'], failed: [] } });
    await flush();
    await Vue.nextTick();
    expect(region.textContent).toContain('quality-test-sent-one');
  });

  it('says when the server refuses, keeps what was typed, and lets the user try again', async () => {
    axios.post.mockRejectedValue({ response: { status: 400 } });
    const { vm, el, panel } = await mountPanel({ status: 'done' });
    panel.chips = [{ kind: 'email', value: 'a@b.co' }];
    await Vue.nextTick();

    submit(el);
    await flush();
    await Vue.nextTick();

    expect(vm.notifier.error).toHaveBeenCalledWith('send-test-error');
    expect(panel.chips).toEqual([{ kind: 'email', value: 'a@b.co' }]);
    expect(panel.canSend).toBe(true);
  });

  it('sends once when submitted again while sending', async () => {
    let answer;
    axios.post.mockImplementation(
      () =>
        new Promise((resolve) => {
          answer = resolve;
        })
    );
    const { el, panel } = await mountPanel({ status: 'done' });
    panel.chips = [{ kind: 'email', value: 'a@b.co' }];
    await Vue.nextTick();

    submit(el);
    await Vue.nextTick();
    expect(panel.canSend).toBe(false);
    submit(el);
    await flush();
    expect(axios.post).toHaveBeenCalledTimes(1);

    answer({});
    await flush();
    expect(panel.canSend).toBe(true);
  });

  it('recalls what is left to fix, without stopping the send', async () => {
    const { el, events, panel } = await mountPanel({
      status: 'done',
      ready: false,
      issueCount: 2,
      checks: [{ status: 'passed' }],
    });
    expect(el.querySelector('.qc-notice').textContent).toContain(
      'send-test-banner-issues'
    );
    const input = el.querySelector('.qc-recipients__input');
    input.value = 'a@b.co';
    input.dispatchEvent(new Event('input'));
    await Vue.nextTick();
    expect(panel.canSend).toBe(true);
    el.querySelector('.qc-notice .qc-link-button').click();
    expect(events.showResults).toBe(true);
  });

  it('offers to run the checks when they never ran', async () => {
    const { el, events } = await mountPanel({ status: 'idle' });
    expect(el.querySelector('.qc-notice').textContent).toContain(
      'The quality checks have not run on this version yet'
    );
    el.querySelector('.qc-notice .qc-link-button').click();
    expect(events.runChecks).toBe(true);
    // Its button is not read with what the notice says.
    expect(el.querySelector('.qc-notice [role="status"]').textContent).toBe(
      'The quality checks have not run on this version yet'
    );
    expect(el.querySelector('[role="status"] .qc-link-button')).toBeNull();
  });

  it('offers to run the checks again, or to see them, once the email changed', async () => {
    const { el, events } = await mountPanel({
      status: 'stale',
      issueCount: 2,
      checks: [{ status: 'passed' }],
    });
    expect(el.querySelector('[role="status"] .qc-link-button')).toBeNull();
    const [rerun, see] = el.querySelectorAll('.qc-notice .qc-link-button');
    rerun.click();
    expect(events.runChecks).toBe(true);
    see.click();
    expect(events.showResults).toBe(true);
  });

  it('says the checks are running, without offering to run them again, the send still open', async () => {
    const { el, panel } = await mountPanel({ status: 'running' });
    expect(el.querySelector('.qc-notice').textContent).toContain(
      'Running checks…'
    );
    expect(el.querySelector('.qc-notice .qc-link-button')).toBeNull();
    const input = el.querySelector('.qc-recipients__input');
    input.value = 'a@b.co';
    input.dispatchEvent(new Event('input'));
    await Vue.nextTick();
    expect(panel.canSend).toBe(true);
  });
});
