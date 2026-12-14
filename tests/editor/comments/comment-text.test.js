/**
 * @jest-environment jsdom
 */

'use strict';

// A comment's text in the thread (ADR 0020): its mentions, by name.

const Vue = require('vue/dist/vue.common');
const {
  CommentText,
} = require('../../../packages/editor/src/js/vue/components/comments/comment-text.js');

Vue.config.productionTip = false;
Vue.config.devtools = false;

const mount = (props) => {
  const el = document.createElement('div');
  document.body.appendChild(el);
  return new Vue({ render: (h) => h(CommentText, { props }) }).$mount(el).$el;
};

afterEach(() => {
  document.body.innerHTML = '';
});

describe("a comment's text", () => {
  it('shows by name the people the comment mentions', () => {
    const root = mount({
      text: 'See @[Ana Lee](ab12)',
      mentions: [{ _id: 'ab12', name: 'Ana Lee' }],
    });
    expect(root.querySelector('.comment-mention').textContent).toBe('@Ana Lee');
  });

  it('keeps as written what looks like a mention of someone not mentioned', () => {
    const root = mount({ text: 'See @[Ana Lee](ab12)', mentions: [] });
    expect(root.querySelector('.comment-mention')).toBeNull();
    expect(root.textContent).toBe('See @[Ana Lee](ab12)');
  });
});
