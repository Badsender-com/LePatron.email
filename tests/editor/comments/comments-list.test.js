/**
 * @jest-environment jsdom
 */

'use strict';

// The comments list in Vue (ADR 0020, boards v3-comments-c1 to c6): it shows
// and asks; the panel carries out.

const Vue = require('vue/dist/vue.common');
const {
  CommentsList,
} = require('../../../packages/editor/src/js/vue/components/comments/comments-list.js');
const {
  CommentsFilter,
} = require('../../../packages/editor/src/js/vue/components/comments/comments-filter.js');

Vue.config.productionTip = false;
Vue.config.devtools = false;

let clock = 0;
const comment = (fields = {}) => ({
  _id: `c${++clock}`,
  _parentComment: null,
  resolved: false,
  decision: null,
  severity: 'info',
  category: 'general',
  blockId: null,
  text: 'Hello',
  createdAt: new Date(2026, 10, 5, 10, clock).toISOString(),
  authorName: `Author ${clock}`,
  ...fields,
});

const EVENTS = [
  'reply',
  'resolve',
  'unresolve',
  'edit',
  'delete',
  'go-to-block',
  'retry',
  'show-new',
  'filter',
];

const t = (key, params = {}) =>
  Object.keys(params).reduce((s, k) => `${s} ${params[k]}`, key);

// `slots(h)` gives the scoped slots, drawn with the render's `h`.
function mount(props = {}, component = CommentsList, slots = () => ({})) {
  const events = [];
  const el = document.createElement('div');
  document.body.appendChild(el);
  const app = new Vue({
    // Reactive: a test may change a prop after mounting.
    data: {
      props: {
        t,
        formatDate: () => 'now',
        labelOf: (id) => `Block ${id}`,
        blockExists: (id) => id !== 'gone',
        can: () => false,
        status: 1,
        ...props,
      },
    },
    render(h) {
      return h(component, {
        props: this.props,
        scopedSlots: slots(h),
        on: Object.fromEntries(
          EVENTS.map((name) => [
            name,
            (payload) => events.push([name, payload]),
          ])
        ),
      });
    },
  }).$mount(el);
  return { app, root: app.$el, events };
}

const texts = (root, selector) =>
  [...root.querySelectorAll(selector)].map((el) =>
    el.textContent.trim().replace(/\s+/g, ' ')
  );

beforeEach(() => {
  clock = 0;
  document.body.innerHTML = '';
});

describe('the comments list', () => {
  it('shows the newest first, each on what it is on', () => {
    const old = comment({ blockId: 'b1' });
    const recent = comment();
    const { root } = mount({ comments: [old, recent] });
    expect(texts(root, '.comment-item__author')).toEqual([
      'Author 2',
      'Author 1',
    ]);
    expect(texts(root, '.comment-item__target')).toEqual([
      'comments-whole-email',
      'Block b1',
    ]);
  });

  it('puts the way to a block at the end of the actions, not after its name', () => {
    const { root } = mount({ comments: [comment({ blockId: 'b1' })] });
    const actions = root.querySelector('.comment-item__actions');
    expect(
      actions.lastElementChild.classList.contains('comment-item__go')
    ).toBe(true);
    expect(
      root.querySelector('.comment-item__target .comment-item__go')
    ).toBeNull();
  });

  it('says a block was deleted, with no way to go to it', () => {
    const { root } = mount({ comments: [comment({ blockId: 'gone' })] });
    expect(root.querySelector('.comment-item__go')).toBeNull();
    expect(root.textContent).toContain('comments-block-deleted');
  });

  it('shows a text as text, mentions by name, never as markup', () => {
    const { root } = mount({
      comments: [
        comment({
          text: '<img src=x onerror=alert(1)> @[Ana](ab12) @[Boss](cd34)',
          mentions: ['ab12'],
        }),
      ],
    });
    const text = root.querySelector('.comment-text');
    expect(text.querySelector('img')).toBeNull();
    // Only who the comment mentions shows as a mention; the rest stays text.
    const mentions = text.querySelectorAll('.comment-mention');
    expect(mentions).toHaveLength(1);
    expect(mentions[0].textContent).toBe('@Ana');
    expect(text.textContent).toContain('@[Boss](cd34)');
  });

  it('shows the priority of an open comment, red only when blocking', () => {
    const { root } = mount({
      comments: [
        comment({ severity: 'blocking' }),
        comment({ severity: 'info' }),
      ],
    });
    expect(root.querySelectorAll('.comment-badge--blocking')).toHaveLength(1);
    expect(root.querySelector('.comment-badge--info')).toBeNull();
  });

  it('shows a request for changes, a decision of older comments', () => {
    const { root } = mount({
      comments: [comment({ decision: 'changes_requested' })],
    });
    expect(root.querySelector('.comment-badge--changes').textContent).toContain(
      'comments-decision-changes-requested'
    );
  });

  it('folds the resolved comments under their count', async () => {
    const { root } = mount({
      comments: [comment({ resolved: true }), comment({ resolved: true })],
    });
    const toggle = root.querySelector('.comments-list__resolved-toggle');
    expect(toggle.textContent).toContain('comments-resolved-count 2');
    expect(root.querySelector('.comment-item')).toBeNull();
    toggle.click();
    await Vue.nextTick();
    expect(root.querySelectorAll('.comment-item')).toHaveLength(2);
    expect(toggle.getAttribute('aria-expanded')).toBe('true');
  });

  it('asks the panel for every action, with the comment', () => {
    const item = comment();
    const { root, events } = mount({ comments: [item], can: () => true });
    [
      'comments-reply',
      'comments-resolve',
      'comments-edit',
      'comments-delete',
    ].forEach((label) =>
      root
        .querySelector(`.comment-item__actions [aria-label="${label}"]`)
        .click()
    );
    expect(events.map(([name]) => name)).toEqual([
      'reply',
      'resolve',
      'edit',
      'delete',
    ]);
    expect(events.every(([, payload]) => payload === item)).toBe(true);
  });

  it('offers editing and deleting only to whom may', () => {
    const { root } = mount({ comments: [comment()] });
    expect(root.querySelector('[aria-label="comments-edit"]')).toBeNull();
    expect(root.querySelector('[aria-label="comments-delete"]')).toBeNull();
  });

  it('names the author of the comment each action is on', () => {
    const { root } = mount({
      comments: [comment(), comment()],
      can: () => true,
    });
    const author = (button) =>
      document.getElementById(button.getAttribute('aria-describedby'))
        .textContent;
    const replies = [
      ...root.querySelectorAll(
        '.comment-item__actions [aria-label="comments-reply"]'
      ),
    ];
    expect(replies.map(author)).toEqual(['Author 2', 'Author 1']);
    ['comments-resolve', 'comments-edit', 'comments-delete'].forEach(
      (label) => {
        const buttons = [
          ...root.querySelectorAll(
            `.comment-item__actions [aria-label="${label}"]`
          ),
        ];
        expect(buttons.map(author)).toEqual(['Author 2', 'Author 1']);
      }
    );
  });

  it('names the author of a reply its delete button is on', () => {
    const parent = comment();
    const reply = comment({ _parentComment: parent._id });
    const { root } = mount({ comments: [parent, reply], can: () => true });
    const button = root.querySelector('.comment-reply__delete');
    expect(
      document.getElementById(button.getAttribute('aria-describedby'))
        .textContent
    ).toBe('Author 2');
  });

  it('names each resolved comment its fold button opens, and points at it once open', async () => {
    const { root } = mount({
      comments: [comment({ resolved: true }), comment({ resolved: true })],
    });
    const toggle = root.querySelector('.comments-list__resolved-toggle');
    expect(toggle.hasAttribute('aria-controls')).toBe(false);
    toggle.click();
    await Vue.nextTick();
    expect(
      document.getElementById(toggle.getAttribute('aria-controls'))
    ).not.toBeNull();

    const folds = [...root.querySelectorAll('.comment-item__fold')];
    expect(folds.map((b) => b.getAttribute('aria-label'))).toEqual([
      'comments-details Author 2',
      'comments-details Author 1',
    ]);
    expect(folds[0].hasAttribute('aria-controls')).toBe(false);
    folds[0].click();
    await Vue.nextTick();
    expect(folds[0].getAttribute('aria-expanded')).toBe('true');
    expect(
      document.getElementById(folds[0].getAttribute('aria-controls'))
    ).not.toBeNull();
  });

  it('puts the edit and the reply under way in their comment alone', () => {
    const editing = comment({ text: 'Being edited' });
    const replying = comment({ text: 'Replied to' });
    const other = comment({ text: 'Left alone' });
    const form = (h, kind) => ({ comment: c }) =>
      h('form', { class: `form-${kind}`, attrs: { 'data-for': c._id } });
    const { root } = mount(
      {
        comments: [editing, replying, other],
        editingId: editing._id,
        replyingId: replying._id,
      },
      CommentsList,
      (h) => ({ edit: form(h, 'edit'), reply: form(h, 'reply') })
    );
    const card = (c) => root.querySelector(`[data-comment-id="${c._id}"]`);

    // The edit takes the text's place; the reply goes under the comment.
    expect(card(editing).querySelector('.form-edit').dataset.for).toBe(
      editing._id
    );
    expect(card(editing).querySelector('.comment-text')).toBeNull();
    expect(card(replying).querySelector('.form-reply').dataset.for).toBe(
      replying._id
    );
    expect(card(replying).querySelector('.comment-text').textContent).toBe(
      'Replied to'
    );
    expect(card(other).querySelector('form')).toBeNull();
    expect(card(other).querySelector('.comment-text').textContent).toBe(
      'Left alone'
    );
    expect(root.querySelectorAll('form')).toHaveLength(2);
  });

  it('gives a comment its replies', () => {
    const root = comment();
    const reply = comment({ _parentComment: root._id, text: 'Done' });
    const { root: el } = mount({ comments: [root, reply] });
    expect(texts(el, '.comment-reply .comment-text')).toEqual(['Done']);
  });
});

describe('an approval in the list', () => {
  it('is an event of the thread, withdrawn by whom may', () => {
    const approval = comment({ decision: 'approved', text: 'Bon pour envoi' });
    const { root, events } = mount({ comments: [approval], can: () => true });
    expect(root.querySelector('.comment-item')).toBeNull();
    expect(
      root
        .querySelector('.comment-approval__head')
        .textContent.replace(/\s+/g, ' ')
    ).toContain('Author 1 comments-approved-the-email');
    expect(root.querySelector('.comment-approval__name').textContent).toBe(
      'Author 1'
    );
    root.querySelector('.comment-approval__withdraw').click();
    expect(events).toEqual([['delete', approval]]);
  });

  it('says which comment lifted it', () => {
    const approval = comment({ decision: 'approved' });
    const after = comment();
    const { root } = mount({ comments: [approval, after] });
    expect(
      root.querySelector('.comment-approval__lifted').textContent
    ).toContain('comments-approval-lifted Author 2');
  });

  it('is lifted by a comment still held behind the pill, as the server counts it', () => {
    const approval = comment({ decision: 'approved' });
    const held = comment();
    const { root } = mount({
      comments: [approval],
      allComments: [approval, held],
      pendingCount: 1,
    });
    expect(root.querySelector('.comment-approval__lifted')).not.toBeNull();
  });

  it('shows the replies written under it', () => {
    const approval = comment({ decision: 'approved' });
    const reply = comment({ _parentComment: approval._id, text: 'Thanks' });
    const { root } = mount({ comments: [approval, reply] });
    expect(
      texts(root, '.comment-approval .comment-reply .comment-text')
    ).toEqual(['Thanks']);
  });

  it('stays out of a block filter', () => {
    const { root } = mount({
      comments: [comment({ decision: 'approved' }), comment({ blockId: 'b1' })],
      filter: 'b1',
    });
    expect(root.querySelector('.comment-approval')).toBeNull();
    expect(root.querySelectorAll('.comment-item')).toHaveLength(1);
  });
});

describe('the states of the list', () => {
  it('says it loads', () => {
    const { root } = mount({ status: 'loading' });
    expect(root.querySelector('.right-panel-state--loading')).not.toBeNull();
  });

  it('says it loads in a live region already in the page', async () => {
    const { app, root } = mount({ status: 1 });
    const region = root.querySelector('.comments-list__status');
    expect(region.getAttribute('role')).toBe('status');
    expect(region.textContent.trim()).toBe('');

    app.props.status = 'loading';
    await Vue.nextTick();
    expect(root.querySelector('.comments-list__status')).toBe(region);
    expect(region.textContent.trim()).toBe('comments-loading');
    // The visible state is not read a second time.
    expect(
      root
        .querySelector('.right-panel-state--loading')
        .getAttribute('aria-hidden')
    ).toBe('true');
  });

  it('keeps the live region of the pill while it loads or fails', () => {
    ['loading', 'error', 1].forEach((status) => {
      const { root } = mount({ status });
      expect(
        root.querySelector('.comments-list__pill[aria-live="polite"]')
      ).not.toBeNull();
    });
  });

  it('says above the list it no longer updates, and offers to retry', () => {
    const { root, events } = mount({ comments: [comment()], loadFailed: true });
    const banner = root.querySelector('.comments-list__stale');
    expect(banner.textContent).toContain('comments-stale');
    banner.querySelector('button').click();
    expect(events).toEqual([['retry', undefined]]);
    expect(root.querySelectorAll('.comment-item')).toHaveLength(1);
  });

  it('says nothing of updates while the list updates, or in place of the error', () => {
    expect(
      mount({ comments: [comment()] }).root.querySelector(
        '.comments-list__stale button'
      )
    ).toBeNull();
    const failed = mount({ status: 'error', loadFailed: true }).root;
    expect(failed.querySelector('.comments-list__stale button')).toBeNull();
    expect(failed.querySelector('.right-panel-state--error')).not.toBeNull();
  });

  it('offers to retry a failed load', () => {
    const { root, events } = mount({ status: 'error' });
    root.querySelector('.right-panel-state--error button').click();
    expect(events).toEqual([['retry', undefined]]);
  });

  it('is empty at full size, compact under a filter', () => {
    expect(
      mount({ comments: [] }).root.querySelector('.right-panel-state--empty')
    ).not.toBeNull();
    expect(
      mount({ comments: [], filter: 'b1' }).root.querySelector(
        '.right-panel-state--compact'
      )
    ).not.toBeNull();
  });

  it('holds the new comments behind a pill, not as empty', () => {
    const { root, events } = mount({ comments: [], pendingCount: 2 });
    expect(root.querySelector('.right-panel-state')).toBeNull();
    root.querySelector('.comments-new-pill').click();
    expect(events).toEqual([['show-new', undefined]]);
  });
});

describe('the filter of the comments', () => {
  it('reads all, or the block selected, each with its count', () => {
    const { root, events } = mount(
      {
        filter: null,
        allCount: 3,
        block: { id: 'b1', label: 'Cover', count: 1 },
      },
      CommentsFilter
    );
    const [all, block] = root.querySelectorAll('button');
    expect(all.getAttribute('aria-pressed')).toBe('true');
    expect(block.textContent.trim()).toBe('Cover · 1');
    block.click();
    expect(events).toEqual([['filter', 'b1']]);
  });

  it('says it only reads while a block is read', () => {
    const { root } = mount(
      {
        filter: 'b1',
        allCount: 3,
        block: { id: 'b1', label: 'Cover', count: 1 },
      },
      CommentsFilter
    );
    expect(root.querySelector('.comments-filter__note').textContent).toBe(
      'comments-filter-note Cover'
    );
    expect(
      mount(
        { filter: null, block: { id: 'b1', label: 'Cover', count: 1 } },
        CommentsFilter
      ).root.querySelector('.comments-filter__note')
    ).toBeNull();
  });

  it('shows « Tous » alone while no block is selected (board c1)', () => {
    const { root } = mount({ block: null }, CommentsFilter);
    // Already read, nothing else to choose: a label, not a button.
    expect(root.querySelectorAll('button')).toHaveLength(0);
    expect(root.querySelectorAll('.comments-filter__chip')).toHaveLength(1);
  });
});
