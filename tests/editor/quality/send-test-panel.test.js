/**
 * @jest-environment jsdom
 */

'use strict';

jest.mock('axios', () => ({
  get: jest.fn(),
  post: jest.fn(),
}));

const axios = require('axios');
const Vue = require('vue/dist/vue.common');
const {
  SendTestPanel,
} = require('../../../packages/editor/src/js/vue/components/quality-drawer/send-test-panel.js');
const {
  normalizeRecipients,
} = require('../../../packages/editor/src/js/vue/components/send-test/send-test-api.js');

Vue.config.productionTip = false;
Vue.config.devtools = false;

const flush = () => new Promise((resolve) => setTimeout(resolve, 0));
const apps = [];

const fr = require('../../../public/lang/badsender-fr.js');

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

describe('the recipients', () => {
  it('are sent as the server reads them: trimmed, without empty entries', () => {
    expect(normalizeRecipients(' a@b.co ; c@d.fr ;; ')).toBe('a@b.co;c@d.fr');
  });
});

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

  it('refuses to send to an invalid address, and says why', async () => {
    const { el, panel } = await mountPanel({ status: 'done' });
    const input = el.querySelector('.qc-recipients__input');
    input.value = 'not an email';
    input.dispatchEvent(new Event('input'));
    await Vue.nextTick();

    submit(el);
    await flush();

    expect(axios.post).not.toHaveBeenCalled();
    expect(el.querySelector('.qc-field__help--error').textContent.trim()).toBe(
      'quality-recipients-invalid'
    );
    expect(panel.canSend).toBe(false);
  });

  it('may send an address only typed: it becomes a chip first', async () => {
    const { el, panel } = await mountPanel({ status: 'done' });
    const input = el.querySelector('.qc-recipients__input');
    input.value = 'a@b.co';
    input.dispatchEvent(new Event('input'));
    await Vue.nextTick();
    expect(panel.canSend).toBe(true);
    submit(el);
    await flush();
    expect(axios.post.mock.calls[0][1].rcpt).toBe('a@b.co');
  });

  it('keeps one chip per address, whatever its case', async () => {
    const { el, panel } = await mountPanel({ status: 'done' });
    const input = el.querySelector('.qc-recipients__input');
    input.value = 'a@b.co A@b.co a@b.co';
    input.dispatchEvent(new Event('input'));
    input.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter' }));
    await Vue.nextTick();
    expect(panel.chips).toEqual([{ kind: 'email', value: 'a@b.co' }]);
  });

  it('closes the lists on Escape, keeping what was typed', async () => {
    const { el } = await mountPanel({ status: 'done' });
    const input = el.querySelector('.qc-recipients__input');
    input.value = 'mark';
    input.dispatchEvent(new Event('input'));
    await Vue.nextTick();
    input.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' }));
    await Vue.nextTick();
    expect(input.value).toBe('mark');
    expect(input.getAttribute('aria-expanded')).toBe('false');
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

  it('no longer says a test was sent once it failed, or once the recipients change', async () => {
    axios.post.mockResolvedValue({ data: { result: ['a@b.co'], failed: [] } });
    const { el, panel } = await mountPanel({ status: 'done' });
    panel.chips = [{ kind: 'email', value: 'a@b.co' }];
    await Vue.nextTick();
    submit(el);
    await flush();
    expect(panel.sent).not.toBeNull();

    panel.chips = [{ kind: 'email', value: 'c@d.fr' }];
    await flush();
    expect(panel.sent).toBeNull();

    submit(el);
    await flush();
    expect(panel.sent).not.toBeNull();
    axios.post.mockRejectedValue({ response: { status: 502 } });
    submit(el);
    await flush();
    await Vue.nextTick();
    expect(panel.sent).toBeNull();
    expect(el.querySelector('.qc-send__sent')).toBeNull();
  });

  it('takes the user back to an invalid address, its error described', async () => {
    const { el } = await mountPanel({ status: 'done' });
    const input = el.querySelector('.qc-recipients__input');
    input.value = 'not-an-email';
    input.dispatchEvent(new Event('input'));
    document.body.focus();
    submit(el);
    await flush();
    await Vue.nextTick();
    expect(document.activeElement).toBe(input);
    const described = input.getAttribute('aria-describedby').split(' ');
    expect(described).toHaveLength(2);
    expect(document.getElementById(described[1]).textContent).toContain(
      'quality-recipients-invalid'
    );
  });

  it('does not take an address on Enter while a word is being composed', async () => {
    const { el, panel } = await mountPanel({ status: 'done' });
    const input = el.querySelector('.qc-recipients__input');
    input.value = 'a@b.co';
    input.dispatchEvent(new Event('input'));
    input.dispatchEvent(
      new KeyboardEvent('keydown', { key: 'Enter', isComposing: true })
    );
    input.dispatchEvent(
      new KeyboardEvent('keydown', { key: 'Enter', keyCode: 229 })
    );
    await Vue.nextTick();
    expect(panel.chips).toEqual([]);
    input.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter' }));
    await Vue.nextTick();
    expect(panel.chips).toEqual([{ kind: 'email', value: 'a@b.co' }]);
  });

  it('says when a second saved list replaces the first', async () => {
    axios.get.mockResolvedValue({
      data: {
        items: [
          { name: 'Marketing team', id: 'g1', emails: 'a@b.co' },
          { name: 'Market research', id: 'g2', emails: 'c@d.fr;e@f.fr' },
        ],
      },
    });
    const { el, panel } = await mountPanel({ status: 'done' });
    const input = el.querySelector('.qc-recipients__input');
    const pick = async (query, index) => {
      input.value = query;
      input.dispatchEvent(new Event('input'));
      await Vue.nextTick();
      el.querySelectorAll('.qc-recipients__option')[index].dispatchEvent(
        new Event('mousedown')
      );
      await Vue.nextTick();
    };
    await pick('market', 0);
    expect(
      el.querySelector('.qc-recipients [aria-live]').textContent
    ).not.toContain('quality-recipients-list-replaced');
    await pick('market', 1);
    expect(panel.selectedGroup.code).toBe('g2');
    expect(
      el.querySelector('.qc-recipients [aria-live]').textContent
    ).toContain('quality-recipients-list-replaced');
    expect(panel.recipientCount).toBe(2);
  });

  it('makes chips of the addresses typed, and of one saved list', async () => {
    const { el, panel } = await mountPanel({ status: 'done' });
    const input = el.querySelector('.qc-recipients__input');
    input.value = 'a@b.co c@d.fr';
    input.dispatchEvent(new Event('input'));
    input.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter' }));
    await Vue.nextTick();
    input.value = 'market';
    input.dispatchEvent(new Event('input'));
    await Vue.nextTick();
    el.querySelector('.qc-recipients__option').dispatchEvent(
      new Event('mousedown')
    );
    await Vue.nextTick();
    expect(panel.chips.map((chip) => chip.value || chip.label)).toEqual([
      'a@b.co',
      'c@d.fr',
      'Marketing team',
    ]);
    // Backspace in the empty field takes the last one off.
    input.dispatchEvent(new KeyboardEvent('keydown', { key: 'Backspace' }));
    await Vue.nextTick();
    expect(panel.chips).toHaveLength(2);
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

  it('names its field: a label for the recipients, the help apart', async () => {
    const { el } = await mountPanel({ status: 'done' });
    const input = el.querySelector('.qc-recipients__input');
    const label = el.querySelector(`label[for="${input.id}"]`);
    expect(label.textContent.trim()).toBe('quality-recipients');
    const help = document.getElementById(
      input.getAttribute('aria-describedby')
    );
    expect(help.textContent).toContain('quality-recipients-help');
  });

  it('loads the saved lists only once the tab is shown', async () => {
    const { app } = await mountPanel({ status: 'done', active: false });
    expect(axios.get).not.toHaveBeenCalled();

    app.extra = { ...app.extra, active: true };
    await flush();
    expect(axios.get).toHaveBeenCalledTimes(1);
    expect(app.$children[0].emailGroups).toHaveLength(1);

    app.extra = { ...app.extra, active: false };
    await flush();
    app.extra = { ...app.extra, active: true };
    await flush();
    expect(axios.get).toHaveBeenCalledTimes(1);
  });

  it('asks for no list without a company', async () => {
    await mountPanel({ status: 'done' }, { metadata: { id: 'm1' } });
    expect(axios.get).not.toHaveBeenCalled();
  });

  it('says when the saved lists could not be loaded', async () => {
    jest.spyOn(console, 'error').mockImplementation(() => {});
    axios.get.mockRejectedValue(new Error('500'));
    const { vm } = await mountPanel({ status: 'done' });
    expect(vm.notifier.error).toHaveBeenCalledWith(
      'The saved lists of addresses could not be loaded'
    );
    console.error.mockRestore();
  });
});
