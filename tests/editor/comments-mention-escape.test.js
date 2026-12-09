/**
 * @jest-environment jsdom
 */

'use strict';

// Escape in a comment field closes the mention suggestions first, and only
// then, once nothing is left to close inside, the comments panel: the Vue
// field (mention-textarea) inside the panel's container, which the
// `rightPanel` binding closes on Escape.

const $ = require('jquery');
const ko = require('knockout');
const Vue = require('vue/dist/vue.common');
const commentsLoader = require('../../packages/editor/src/js/ext/badsender-comments.js');
const {
  MentionTextarea,
} = require('../../packages/editor/src/js/vue/components/comments/mention-textarea.js');

Vue.config.productionTip = false;
Vue.config.devtools = false;

const USERS = [{ _id: 'ab12', name: 'Ana Roe', email: 'ana@example.com' }];

async function mount() {
  jest.useFakeTimers();
  // Nothing reaches the server: the comments and counts load in the background.
  jest.spyOn($, 'ajax').mockImplementation(() => $.Deferred().promise());
  const vm = {
    t: (key) => key,
    selectedBlock: ko.observable(null),
    content: () => ({ mainBlocks: () => ({ blocks: () => [] }) }),
  };
  commentsLoader({ metadata: { id: 'm1', groupId: 'g1' } })(vm);
  document.body.innerHTML = `
    <div id="toolcomments" data-bind="rightPanel: 'comments'">
      <div id="field"></div>
    </div>`;
  ko.applyBindings(vm, document.body);
  // The field, as the panel draws it: its text given back to it.
  new Vue({
    data: { text: '' },
    render(h) {
      return h(MentionTextarea, {
        props: { value: this.text, users: USERS, label: 'comment' },
        on: { input: (value) => (this.text = value) },
      });
    },
  }).$mount(document.getElementById('field'));
  vm.rightPanel.show('comments');
  return { vm, field: document.querySelector('#toolcomments textarea') };
}

// « @A » typed: the suggestions open.
async function typeMention(field) {
  field.value = '@A';
  field.setSelectionRange(2, 2);
  field.dispatchEvent(new Event('input'));
  await Vue.nextTick();
}

const suggestionsShown = () =>
  document.querySelector('[role="listbox"]').style.display !== 'none';

const press = (target, key) => {
  const event = new KeyboardEvent('keydown', {
    key,
    bubbles: true,
    cancelable: true,
  });
  target.dispatchEvent(event);
  return event;
};

afterEach(() => {
  ko.cleanNode(document.body);
  document.body.innerHTML = '';
  jest.clearAllTimers();
  jest.useRealTimers();
  jest.restoreAllMocks();
});

describe('Escape in a comment field', () => {
  it('closes the mention suggestions and leaves the panel open', async () => {
    const { vm, field } = await mount();
    await typeMention(field);
    expect(suggestionsShown()).toBe(true);

    const event = press(field, 'Escape');
    await Vue.nextTick();

    expect(suggestionsShown()).toBe(false);
    expect(event.defaultPrevented).toBe(true);
    expect(vm.showComments()).toBe(true);
  });

  it('closes the panel when no suggestion is open', async () => {
    const { vm, field } = await mount();

    const event = press(field, 'Escape');

    expect(event.defaultPrevented).toBe(false);
    expect(vm.showComments()).toBe(false);
  });

  it('lets the other keys through', async () => {
    const { vm, field } = await mount();
    await typeMention(field);

    const event = press(field, 'a');
    await Vue.nextTick();

    expect(event.defaultPrevented).toBe(false);
    expect(suggestionsShown()).toBe(true);
    expect(vm.showComments()).toBe(true);
  });
});
