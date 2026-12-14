/**
 * @jest-environment jsdom
 */

'use strict';

// The recipients of the « Tester l'email » tab: the chips of addresses and of
// saved lists, their field, and the lists loaded from the server. The send
// itself is in send-test-panel.test.js.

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
const {
  normalizeRecipients,
} = require('../../../packages/editor/src/js/vue/components/send-test/send-test-api.js');

setupPanels();

describe('the recipients', () => {
  it('are sent as the server reads them: trimmed, without empty entries', () => {
    expect(normalizeRecipients(' a@b.co ; c@d.fr ;; ')).toBe('a@b.co;c@d.fr');
  });
});

describe('SendTestPanel: the recipients', () => {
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
