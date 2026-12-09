/**
 * @jest-environment jsdom
 */

'use strict';

// Mentions in the text of a comment (ADR 0020): the list of people, at the
// keyboard and for a screen reader.

const Vue = require('vue/dist/vue.common');
const {
  MentionTextarea,
} = require('../../../packages/editor/src/js/vue/components/comments/mention-textarea.js');

Vue.config.productionTip = false;
Vue.config.devtools = false;

const t = (key, params = {}) =>
  Object.keys(params).reduce((s, k) => `${s} ${params[k]}`, key);

const USERS = [
  { _id: 'u1', name: 'Ana Lee', email: 'ana@example.com' },
  { _id: 'u2', name: 'Tom Roe', email: 'tom@example.com' },
  { _id: 'u3', name: '', email: 'noname@example.com' },
];

// The parent holds the text, as the store does: without it, the field would
// go back to its prop at the next render.
function mount(props = {}) {
  const events = [];
  const el = document.createElement('div');
  document.body.appendChild(el);
  const app = new Vue({
    data: () => ({ text: '' }),
    render(h) {
      return h(MentionTextarea, {
        props: {
          label: 'Comment',
          users: USERS,
          t,
          value: this.text,
          ...props,
        },
        on: {
          input: (p) => {
            this.text = p;
            events.push(['input', p]);
          },
          mention: (p) => events.push(['mention', p]),
        },
      });
    },
  }).$mount(el);
  const root = app.$el;
  return { root, events, textarea: root.querySelector('textarea') };
}

const key = (el, name, init = {}) => {
  const event = new KeyboardEvent('keydown', {
    key: name,
    bubbles: true,
    cancelable: true,
    ...init,
  });
  el.dispatchEvent(event);
  return event;
};

// Types the text, the caret at `caret` (the end by default).
const type = async (textarea, value, caret = value.length) => {
  textarea.value = value;
  textarea.setSelectionRange(caret, caret);
  textarea.dispatchEvent(new Event('input'));
  await Vue.nextTick();
};

const mentioned = (events) =>
  events.filter(([name]) => name === 'mention').map(([, m]) => m.userId);

afterEach(() => {
  document.body.innerHTML = '';
});

describe('the list of people to mention', () => {
  it('chooses among what is left when a click narrows the list', async () => {
    const { textarea, events } = mount();
    // The caret right after « @ »: everyone with a name.
    await type(textarea, '@a', 1);
    key(textarea, 'ArrowDown');
    await Vue.nextTick();
    // A click puts the caret after « a »: only Ana is left.
    textarea.setSelectionRange(2, 2);
    textarea.dispatchEvent(new Event('click'));
    await Vue.nextTick();
    key(textarea, 'Enter');
    expect(mentioned(events)).toEqual(['u1']);
  });

  it('never proposes a user without a name', async () => {
    const { root, textarea } = mount();
    await type(textarea, '@');
    expect(root.querySelectorAll('[role="option"]')).toHaveLength(2);
  });
});

describe('Tab and Enter in the list', () => {
  it('leaves the field on Tab, the list closed, when no one was picked with the arrows', async () => {
    const { root, textarea, events } = mount();
    await type(textarea, '@');
    const event = key(textarea, 'Tab');
    await Vue.nextTick();
    expect(event.defaultPrevented).toBe(false);
    expect(mentioned(events)).toEqual([]);
    expect(root.querySelector('[role="listbox"]').style.display).toBe('none');
  });

  it('inserts on Tab the person picked with the arrows', async () => {
    const { textarea, events } = mount();
    await type(textarea, '@');
    key(textarea, 'ArrowDown');
    const event = key(textarea, 'Tab');
    expect(event.defaultPrevented).toBe(true);
    expect(mentioned(events)).toEqual(['u2']);
  });

  it('never inserts on Shift+Tab', async () => {
    const { textarea, events } = mount();
    await type(textarea, '@');
    key(textarea, 'ArrowDown');
    const event = key(textarea, 'Tab', { shiftKey: true });
    expect(event.defaultPrevented).toBe(false);
    expect(mentioned(events)).toEqual([]);
  });

  it('inserts the first person on Enter', async () => {
    const { textarea, events } = mount();
    await type(textarea, '@');
    key(textarea, 'Enter');
    expect(mentioned(events)).toEqual(['u1']);
  });
});

describe('the field, for a screen reader', () => {
  it('is a combobox that says whether its list is open', async () => {
    const { textarea } = mount();
    expect(textarea.getAttribute('role')).toBe('combobox');
    expect(textarea.getAttribute('aria-haspopup')).toBe('listbox');
    expect(textarea.getAttribute('aria-autocomplete')).toBe('list');
    expect(textarea.getAttribute('aria-multiline')).toBe('true');
    expect(textarea.getAttribute('aria-expanded')).toBe('false');
    expect(textarea.hasAttribute('aria-controls')).toBe(false);
    expect(textarea.hasAttribute('aria-activedescendant')).toBe(false);
    await type(textarea, '@');
    expect(textarea.getAttribute('aria-expanded')).toBe('true');
    const list = document.getElementById(
      textarea.getAttribute('aria-controls')
    );
    expect(list.getAttribute('role')).toBe('listbox');
    const active = document.getElementById(
      textarea.getAttribute('aria-activedescendant')
    );
    expect(active.textContent).toContain('Ana Lee');
  });

  it('points only at an option that exists', async () => {
    const { textarea } = mount();
    await type(textarea, '@a', 1);
    key(textarea, 'ArrowDown');
    textarea.setSelectionRange(2, 2);
    textarea.dispatchEvent(new Event('click'));
    await Vue.nextTick();
    const id = textarea.getAttribute('aria-activedescendant');
    expect(document.getElementById(id).textContent).toContain('Ana Lee');
  });

  it('says politely how many people may be mentioned', async () => {
    const { root, textarea } = mount();
    const status = root.querySelector('[role="status"]');
    expect(status.getAttribute('aria-live')).toBe('polite');
    expect(status.textContent.trim()).toBe('');
    await type(textarea, '@');
    expect(status.textContent.trim()).toBe('comments-mention-count 2');
    await type(textarea, '@to');
    expect(status.textContent.trim()).toBe('comments-mention-count-one 1');
    await type(textarea, 'done');
    expect(status.textContent.trim()).toBe('');
  });
});
