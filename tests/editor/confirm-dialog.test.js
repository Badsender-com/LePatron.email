/**
 * @jest-environment jsdom
 */

'use strict';

// The editor's own « Are you sure? »: what it promises in place of the
// browser's confirm(): a question answered, the keyboard kept inside, the
// page left as it was found.

const {
  confirmDialog,
} = require('../../packages/editor/src/js/ext/confirm-dialog');

const flush = () => new Promise((resolve) => setTimeout(resolve, 0));
const dialogs = () => document.querySelectorAll('.bs-confirm');
const button = (name) => document.querySelector(`.bs-confirm__actions ${name}`);
const cancel = () => button('.btn-flat');
const confirmButton = () => button('.btn');

function press(key, options = {}) {
  const event = new window.KeyboardEvent('keydown', {
    key,
    bubbles: true,
    cancelable: true,
    ...options,
  });
  document.body.dispatchEvent(event);
  return event;
}

let opener;
beforeEach(() => {
  document.body.innerHTML = '<button id="opener">open</button>';
  opener = document.getElementById('opener');
  opener.focus();
});

describe('confirmDialog', () => {
  it('asks the question and resolves true on the confirming button', async () => {
    const answer = confirmDialog('Delete it?', { confirmLabel: 'Delete' });
    await flush();
    expect(document.querySelector('.bs-confirm__message').textContent).toBe(
      'Delete it?'
    );
    expect(confirmButton().textContent).toBe('Delete');
    confirmButton().click();
    expect(await answer).toBe(true);
  });

  it('resolves false on Cancel, and removes itself from the page', async () => {
    const answer = confirmDialog('Delete it?');
    await flush();
    cancel().click();
    expect(await answer).toBe(false);
    expect(dialogs()).toHaveLength(0);
  });

  it('resolves false on a click on the backdrop', async () => {
    const answer = confirmDialog('Delete it?');
    await flush();
    document.querySelector('.bs-confirm').click();
    expect(await answer).toBe(false);
  });

  it('resolves false on Escape, without letting the modal under it hear it', async () => {
    const underneath = jest.fn();
    document.addEventListener('keydown', underneath);
    const answer = confirmDialog('Delete it?');
    await flush();
    const event = press('Escape');
    expect(await answer).toBe(false);
    expect(event.defaultPrevented).toBe(true);
    expect(underneath).not.toHaveBeenCalled();
    document.removeEventListener('keydown', underneath);
  });

  it('puts the focus on Cancel for a destructive action', async () => {
    confirmDialog('Delete it?');
    await flush();
    expect(document.activeElement).toBe(cancel());
  });

  it('puts the focus on the confirming button for a harmless one', async () => {
    confirmDialog('Reload?', { tone: 'default' });
    await flush();
    expect(document.activeElement).toBe(confirmButton());
    expect(confirmButton().className).not.toContain('bs-confirm__danger');
  });

  it('keeps Tab between its two buttons', async () => {
    confirmDialog('Delete it?');
    await flush();
    expect(document.activeElement).toBe(cancel());
    press('Tab');
    expect(document.activeElement).toBe(confirmButton());
    press('Tab');
    expect(document.activeElement).toBe(cancel());
    press('Tab', { shiftKey: true });
    expect(document.activeElement).toBe(confirmButton());
  });

  it('gives the focus back to where it was', async () => {
    const answer = confirmDialog('Delete it?');
    await flush();
    expect(document.activeElement).not.toBe(opener);
    cancel().click();
    await answer;
    expect(document.activeElement).toBe(opener);
  });

  // Opened from a backdrop click, or the action closed what it came from:
  // the focus is not left on the page's body when a modal is still open.
  it('gives the focus to the modal under it when it came from nowhere', async () => {
    document.body.insertAdjacentHTML(
      'beforeend',
      '<div class="bs-modal-overlay"><button id="in-modal">ok</button></div>'
    );
    opener.blur();
    expect(document.activeElement).toBe(document.body);
    const answer = confirmDialog('Delete it?');
    await flush();
    cancel().click();
    await answer;
    expect(document.activeElement).toBe(document.getElementById('in-modal'));
  });

  it('does not throw when the element it came from is gone', async () => {
    const answer = confirmDialog('Delete it?');
    await flush();
    opener.remove();
    expect(() => cancel().click()).not.toThrow();
    expect(await answer).toBe(false);
    expect(dialogs()).toHaveLength(0);
  });

  it('names its message to a screen reader, one id per dialog', async () => {
    confirmDialog('First?', { title: 'One' });
    confirmDialog('Second?', { title: 'Two' });
    await flush();
    const ids = Array.from(
      document.querySelectorAll('[id^="bs-confirm-"]')
    ).map((node) => node.id);
    expect(new Set(ids).size).toBe(ids.length);
    document.querySelectorAll('[role="alertdialog"]').forEach((card) => {
      expect(
        document.getElementById(card.getAttribute('aria-describedby'))
      ).not.toBeNull();
    });
  });

  it('takes its labels from the editor’s translation', async () => {
    const t = (key) => ({ 'confirm-dialog-cancel': 'Annuler' }[key] || key);
    confirmDialog('Q', { t });
    await flush();
    expect(cancel().textContent).toBe('Annuler');
    // A key with no translation falls back to a plain word.
    expect(confirmButton().textContent).toBe('Confirm');
  });
});
