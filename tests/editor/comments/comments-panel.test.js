/**
 * @jest-environment jsdom
 */

'use strict';

// The comments panel in Vue, on the editor's comments (ADR 0020, P8): what
// it shows comes from the store, what it writes goes through the view model.

jest.mock('../../../packages/editor/src/js/ext/confirm-dialog', () => ({
  confirmDialog: jest.fn(() => Promise.resolve(true)),
}));
const {
  confirmDialog,
} = require('../../../packages/editor/src/js/ext/confirm-dialog');
const $ = require('jquery');
const ko = require('knockout');
const Vue = require('vue/dist/vue.common');
const commentsLoader = require('../../../packages/editor/src/js/ext/badsender-comments.js');
const {
  CommentsPanel,
} = require('../../../packages/editor/src/js/vue/components/comments/comments-panel.js');
const {
  capabilitiesOfRole,
} = require('../../../packages/shared/access/roles.js');
const { fakeViewModel } = require('../quality/fake-view-model');

Vue.config.productionTip = false;
Vue.config.devtools = false;

// Timers are fake (the store refreshes on an interval): promises only.
const flush = async () => {
  for (let i = 0; i < 10; i += 1) await Promise.resolve();
};

let clock = 0;
const comment = (fields = {}) => ({
  _id: `c${++clock}`,
  _parentComment: null,
  resolved: false,
  decision: null,
  severity: 'info',
  category: 'general',
  blockId: null,
  text: `Comment ${clock}`,
  createdAt: new Date(2026, 10, 5, 10, clock).toISOString(),
  authorName: 'Ana',
  _author: { id: 'u1' },
  ...fields,
});

// The server: the list, then whatever is posted, as it would answer it.
function server(items) {
  const posted = [];
  jest.spyOn($, 'ajax').mockImplementation((options) => {
    if (options.method === 'POST') {
      const body = JSON.parse(options.data);
      posted.push(body);
      options.success(
        comment({ ...body, _parentComment: body.parentCommentId || null })
      );
    } else if (options.method === 'PATCH') {
      const id = /comments\/([^/]+)/.exec(options.url)[1];
      const found = items.find((c) => c._id === id) || {};
      options.success({ ...found, resolved: /\/resolve$/.test(options.url) });
    } else if (options.method === 'DELETE') {
      options.success({});
    } else if (/\/comments$/.test(options.url)) {
      options.success({ items });
    } else if (/counts$|unresolved-count$/.test(options.url)) {
      options.success(/counts$/.test(options.url) ? {} : { count: 0 });
    }
    return $.Deferred().promise();
  });
  return posted;
}

async function open({ items = [], role = 'reviewer' } = {}) {
  const posted = server(items);
  const vm = fakeViewModel({ blocks: [{ id: 'b1', type: 'heroBlock' }] });
  vm.selectedBlock = ko.observable(null);
  vm.currentUser = ko.observable({
    id: 'u1',
    capabilities: capabilitiesOfRole(role),
  });
  vm.managesCurrentGroup = () => false;
  vm.notifier = { success: jest.fn(), error: jest.fn(), warning: jest.fn() };
  commentsLoader({ metadata: { id: 'm1', groupId: 'g1' } })(vm);
  // Where the editor draws the panel: « Afficher » looks for its cards there.
  const host = document.createElement('div');
  host.id = 'toolcomments';
  document.body.appendChild(host);
  const el = document.createElement('div');
  host.appendChild(el);
  const app = new Vue({
    render: (h) => h(CommentsPanel, { props: { vm } }),
  }).$mount(el);
  vm.showComments(true);
  await flush();
  await Vue.nextTick();
  return { vm, root: app.$el, posted, app };
}

beforeEach(() => {
  clock = 0;
  jest.useFakeTimers('legacy');
});

afterEach(() => {
  jest.clearAllTimers();
  jest.useRealTimers();
  jest.restoreAllMocks();
  document.body.innerHTML = '';
});

describe('the comments panel', () => {
  it('shows the comments of the email, and counts the unresolved in its header', async () => {
    const { root } = await open({
      items: [comment(), comment({ resolved: true })],
    });
    expect(root.querySelector('#comments-panel-title').textContent).toBe(
      'comments-title'
    );
    expect(
      root.querySelector('.right-panel-shell__count').textContent
    ).toContain('1');
    expect(root.querySelectorAll('.comment-item')).toHaveLength(1);
  });

  it('says « Validé » in its header once the email is approved', async () => {
    const { root } = await open({ items: [comment({ decision: 'approved' })] });
    expect(
      root.querySelector('.comments-panel__approved').textContent
    ).toContain('comments-approved-badge');
    expect(root.querySelector('.right-panel-shell__count')).toBeNull();
  });

  it('posts the draft on its target, once, and empties it', async () => {
    const { vm, root, posted } = await open();
    vm.commentsStore.draftText('Fix the price');
    vm.commentsStore.setTarget('b1');
    await Vue.nextTick();
    const form = root.querySelector('.comment-composer');
    form.dispatchEvent(new Event('submit'));
    form.dispatchEvent(new Event('submit'));
    await flush();
    expect(posted).toEqual([
      expect.objectContaining({
        text: 'Fix the price',
        blockId: 'b1',
        decision: null,
      }),
    ]);
    expect(vm.commentsStore.draftText()).toBe('');
  });

  it('approves the email for a reviewer, never over an open blocking comment', async () => {
    const { root, posted } = await open({
      items: [comment({ severity: 'blocking' })],
    });
    const approve = root.querySelector('.comment-composer__approve');
    expect(approve.getAttribute('aria-disabled')).toBe('true');
    approve.click();
    await flush();
    expect(posted).toEqual([]);
  });

  it('offers no second approval once the email is approved', async () => {
    const { root } = await open({ items: [comment({ decision: 'approved' })] });
    expect(root.querySelector('.comment-composer__approve')).toBeNull();
  });

  it('approves with neither type nor priority, whatever the draft says', async () => {
    const { vm, root, posted } = await open();
    vm.commentsStore.draftSeverity('blocking');
    vm.commentsStore.draftCategory('design');
    await Vue.nextTick();
    root.querySelector('.comment-composer__approve').click();
    await flush();
    expect(posted).toEqual([
      expect.objectContaining({
        decision: 'approved',
        category: 'general',
        severity: 'info',
      }),
    ]);
  });

  it('approves with « Bon pour envoi », and leaves the draft in its field', async () => {
    const { vm, root, posted } = await open();
    vm.commentsStore.draftText('Fix the price');
    vm.commentsStore.setTarget('b1');
    await Vue.nextTick();
    root.querySelector('.comment-composer__approve').click();
    await flush();
    expect(posted).toEqual([
      expect.objectContaining({
        text: 'comments-decision-approve-default-text',
        decision: 'approved',
        blockId: null,
      }),
    ]);
    expect(vm.commentsStore.draftText()).toBe('Fix the price');
    // The list shows the whole email, where the approval is.
    expect(vm.commentsStore.target()).toBeNull();
    // The panel open: said to screen readers, no message over its foot.
    expect(vm.commentsAnnouncement()).toBe('comments-approval-posted');
    expect(vm.notifier.success).not.toHaveBeenCalled();
    expect(root.querySelector('[aria-live="polite"]').textContent).toBe(
      'comments-approval-posted'
    );
  });

  it('keeps the focus in the panel when a comment leaves its place', async () => {
    const { root } = await open({ items: [comment()] });
    root.querySelector('[aria-label="comments-resolve"]').click();
    await flush();
    await Vue.nextTick();
    await Vue.nextTick();
    expect(document.activeElement.id).toBe('comments-panel-title');
  });

  it('says « Commentaire résolu » again for a second comment resolved', async () => {
    const items = [comment(), comment()];
    const { vm, root } = await open({ items });
    const region = root.querySelector('[aria-live="polite"]');
    const said = [];
    new MutationObserver(() => said.push(region.textContent)).observe(region, {
      childList: true,
      characterData: true,
      subtree: true,
    });
    for (const item of items) {
      vm.commentsActions.resolve(item);
      await flush();
      await Vue.nextTick();
      await flush();
    }
    // Emptied between the two: the same words, written twice, are read twice.
    expect(said).toEqual(['comments-resolved', '', 'comments-resolved']);
  });

  it('offers no approval to a writer', async () => {
    const { root } = await open({ role: 'writer' });
    expect(root.querySelector('.comment-composer__approve')).toBeNull();
  });

  it('replies under a comment, on its block, as a plain info', async () => {
    const parent = comment({ blockId: 'b1', severity: 'blocking' });
    const { root, posted } = await open({ items: [parent] });
    root.querySelector('[aria-label="comments-reply"]').click();
    await Vue.nextTick();
    const textarea = root.querySelector('.comment-inline-form textarea');
    textarea.value = 'Done';
    textarea.dispatchEvent(new Event('input'));
    await Vue.nextTick();
    root
      .querySelector('.comment-inline-form')
      .dispatchEvent(new Event('submit'));
    await flush();
    expect(posted).toEqual([
      expect.objectContaining({
        text: 'Done',
        parentCommentId: parent._id,
        blockId: 'b1',
        severity: 'info',
      }),
    ]);
    await Vue.nextTick();
    expect(root.querySelector('.comment-inline-form')).toBeNull();
  });

  it('edits a comment with its mentions shown by name, and stores them as before', async () => {
    const own = comment({ text: 'Ask @[Tom Roe](ab12)' });
    const { root } = await open({ items: [own] });
    $.ajax.mockClear();
    root.querySelector('[aria-label="comments-edit"]').click();
    await Vue.nextTick();
    const textarea = root.querySelector('.comment-inline-form textarea');
    expect(textarea.value).toBe('Ask @Tom Roe');
    textarea.value = 'Ask @Tom Roe again';
    textarea.dispatchEvent(new Event('input'));
    await Vue.nextTick();
    root
      .querySelector('.comment-inline-form')
      .dispatchEvent(new Event('submit'));
    await flush();
    const patch = $.ajax.mock.calls.find(
      ([options]) => options.method === 'PATCH'
    );
    expect(JSON.parse(patch[0].data)).toEqual({
      text: 'Ask @[Tom Roe](ab12) again',
      mentions: ['ab12'],
    });
  });

  // The levels of the path, as read: name and count.
  const levels = (root) =>
    [...root.querySelectorAll('.comments-panel__target label')].map((label) =>
      label.textContent.trim().replace(/\s+/g, ' ')
    );

  it('shows the whole email alone while no block is commented nor selected', async () => {
    const { root } = await open({ items: [comment()] });
    expect(levels(root)).toEqual(['comments-whole-email 1']);
  });

  it('counts the comments to resolve alone, as the title does', async () => {
    const { root } = await open({
      items: [comment({ blockId: 'b1', resolved: true }), comment()],
    });
    expect(levels(root)).toEqual(['comments-whole-email 1']);
  });

  it('keeps a commented block in the path, selected or not, and reads it from there', async () => {
    const { vm, root } = await open({
      items: [comment({ blockId: 'b1' }), comment()],
    });
    expect(levels(root)).toHaveLength(2);
    expect(levels(root)[0]).toBe('comments-whole-email 2');
    expect(levels(root)[1]).toMatch(/ 1$/);
    root.querySelectorAll('.comments-panel__target input')[1].click();
    await Vue.nextTick();
    expect(vm.commentsStore.target()).toBe('b1');
    expect(root.querySelectorAll('.comment-item')).toHaveLength(1);
  });

  it('reads and writes on the block selected, and on the whole email once picked', async () => {
    const { vm, root } = await open({
      items: [comment({ blockId: 'b1' }), comment()],
    });
    vm.selectedBlock({ id: () => 'b1' });
    await Vue.nextTick();
    expect(levels(root)).toHaveLength(2);
    expect(vm.commentsStore.target()).toBe('b1');
    expect(root.querySelectorAll('.comment-item')).toHaveLength(1);
    root.querySelector('.comments-panel__target input').click();
    await Vue.nextTick();
    expect(vm.commentsStore.target()).toBeNull();
    expect(root.querySelectorAll('.comment-item')).toHaveLength(2);
  });

  it('keeps a target that is not the block selected, as the quality control sets it', async () => {
    const { vm, root } = await open();
    vm.commentsStore.setTarget('b1');
    await Vue.nextTick();
    expect(levels(root)).toHaveLength(2);
    expect(
      root.querySelector('.comments-panel__target input:checked').value
    ).toBe('b1');
  });

  it('names a block by its type and its place in the email (board c1)', async () => {
    const { root } = await open({ items: [comment({ blockId: 'b1' })] });
    expect(root.querySelector('.comment-item__target').textContent).toContain(
      'comments-block-place'
    );
  });

  it('lets the author of an approval edit its text, in the panel form', async () => {
    const approval = comment({ decision: 'approved', text: 'Bon pour envoi' });
    const { root } = await open({ items: [approval] });
    $.ajax.mockClear();
    root.querySelector('.comment-approval__edit').click();
    await Vue.nextTick();
    const textarea = root.querySelector(
      '.comment-approval .comment-inline-form textarea'
    );
    expect(textarea.value).toBe('Bon pour envoi');
    textarea.value = 'Bon pour envoi, merci';
    textarea.dispatchEvent(new Event('input'));
    await Vue.nextTick();
    root
      .querySelector('.comment-inline-form')
      .dispatchEvent(new Event('submit'));
    await flush();
    const patch = $.ajax.mock.calls.find(
      ([options]) => options.method === 'PATCH'
    );
    expect(patch[0].url).toBe(`/api/comments/${approval._id}`);
    expect(JSON.parse(patch[0].data).text).toBe('Bon pour envoi, merci');
    await Vue.nextTick();
    expect(root.querySelector('.comment-inline-form')).toBeNull();
  });

  it('offers no « Modifier » on an approval to whoever did not write it', async () => {
    const { root } = await open({
      items: [comment({ decision: 'approved', _author: { id: 'u2' } })],
    });
    expect(root.querySelector('.comment-approval')).not.toBeNull();
    expect(root.querySelector('.comment-approval__edit')).toBeNull();
  });

  it('keeps a reply written under an approval, which its author may delete', async () => {
    const approval = comment({ decision: 'approved', _author: { id: 'u2' } });
    const own = comment({ _parentComment: approval._id, text: 'Thanks' });
    const other = comment({
      _parentComment: approval._id,
      _author: { id: 'u3' },
    });
    confirmDialog.mockResolvedValue(true);
    const { root } = await open({ items: [approval, own, other] });
    const replies = root.querySelectorAll('.comment-approval .comment-reply');
    expect(replies).toHaveLength(2);
    expect(replies[1].querySelector('.comment-reply__delete')).toBeNull();
    replies[0].querySelector('.comment-reply__delete').click();
    await flush();
    const del = $.ajax.mock.calls.find(
      ([options]) => options.method === 'DELETE'
    );
    expect(del[0].url).toBe(`/api/comments/${own._id}`);
  });

  describe('a refresh while a reply is written (ADR 0020)', () => {
    const replyWith = async (root, text) => {
      root.querySelector('[aria-label="comments-reply"]').click();
      await Vue.nextTick();
      const textarea = root.querySelector('.comment-inline-form textarea');
      textarea.value = text;
      textarea.dispatchEvent(new Event('input'));
      await Vue.nextTick();
    };

    it.each([
      ['resolved', (items) => (items[0] = { ...items[0], resolved: true })],
      ['deleted', (items) => items.splice(0, 1)],
    ])(
      'keeps the card and the text of a comment %s meanwhile',
      async (_label, change) => {
        const items = [comment()];
        const { vm, root } = await open({ items });
        await replyWith(root, 'On it');
        change(items);
        await vm.commentsStore.refresh();
        await flush();
        await Vue.nextTick();
        expect(root.querySelectorAll('.comment-item')).toHaveLength(1);
        expect(root.querySelector('.comment-item--resolved')).toBeNull();
        expect(root.querySelector('.comment-inline-form textarea').value).toBe(
          'On it'
        );
      }
    );

    it('keeps the comment being edited as it is', async () => {
      const items = [comment({ text: 'Before' })];
      const { vm, root } = await open({ items });
      root.querySelector('[aria-label="comments-edit"]').click();
      await Vue.nextTick();
      items.splice(0, 1);
      await vm.commentsStore.refresh();
      await flush();
      await Vue.nextTick();
      expect(root.querySelector('.comment-inline-form textarea').value).toBe(
        'Before'
      );
    });

    it('closes the reply once the new comments shown take its comment away', async () => {
      const items = [comment()];
      const { vm, root } = await open({ items });
      await replyWith(root, 'On it');
      items.splice(0, 1, comment());
      await vm.commentsStore.refresh();
      await flush();
      await Vue.nextTick();
      root.querySelector('.comments-new-pill').click();
      await Vue.nextTick();
      expect(root.querySelector('.comment-inline-form')).toBeNull();
      expect(vm.commentsStore.replyingTo()).toBeNull();
    });
  });

  describe('the focus once a comment leaves its place', () => {
    const settle = async () => {
      await flush();
      await Vue.nextTick();
      await Vue.nextTick();
    };
    const card = (root, c) =>
      root.querySelector(`[data-comment-id="${c._id}"]`);
    const focused = () => document.activeElement.dataset.commentId;

    it.each([
      ['comments-resolve', {}],
      ['comments-delete', {}],
      ['comments-unresolve', { resolved: true }],
    ])('goes to the next card after %s', async (label, fields) => {
      const [older, middle, newer] = [
        comment(fields),
        comment(fields),
        comment(fields),
      ];
      confirmDialog.mockResolvedValue(true);
      const { root } = await open({ items: [older, middle, newer] });
      if (fields.resolved) {
        root.querySelector('.comments-list__resolved-toggle').click();
        await Vue.nextTick();
      }
      if (fields.resolved) {
        card(root, middle).querySelector('.comment-item__fold').click();
        await Vue.nextTick();
      }
      card(root, middle).querySelector(`[aria-label="${label}"]`).click();
      await settle();
      expect(focused()).toBe(older._id);
    });

    it('goes to the card before when it was the last one', async () => {
      const [older, newer] = [comment(), comment()];
      const { root } = await open({ items: [older, newer] });
      card(root, older)
        .querySelector('[aria-label="comments-resolve"]')
        .click();
      await settle();
      expect(focused()).toBe(newer._id);
    });

    it('goes to the title when the list is left empty', async () => {
      const only = comment();
      confirmDialog.mockResolvedValue(true);
      const { root } = await open({ items: [only] });
      root.querySelector('[aria-label="comments-delete"]').click();
      await settle();
      expect(document.activeElement.id).toBe('comments-panel-title');
    });

    it('stays where it is when the deletion is cancelled', async () => {
      const only = comment();
      confirmDialog.mockResolvedValue(false);
      const { root } = await open({ items: [only] });
      const button = root.querySelector('[aria-label="comments-delete"]');
      button.focus();
      button.click();
      await settle();
      expect(document.activeElement).toBe(button);
    });
  });

  it.each([
    ['comments-resolve', 'PATCH', {}],
    ['comments-unresolve', 'PATCH', { resolved: true }],
    ['comments-delete', 'DELETE', {}],
  ])(
    'sends one request for a double click on %s',
    async (label, method, fields) => {
      const target = comment(fields);
      confirmDialog.mockResolvedValue(true);
      const { root } = await open({ items: [target] });
      $.ajax.mockClear();
      if (fields.resolved) {
        root.querySelector('.comments-list__resolved-toggle').click();
        await Vue.nextTick();
        root.querySelector('.comment-item__fold').click();
        await Vue.nextTick();
      }
      const button = root.querySelector(`[aria-label="${label}"]`);
      button.click();
      button.click();
      await flush();
      const sent = $.ajax.mock.calls.filter(([o]) => o.method === method);
      expect(sent).toHaveLength(1);
    }
  );

  describe('showing the new comments', () => {
    const show = async (vm, root) => {
      await Vue.nextTick();
      root.querySelector('.comments-new-pill').click();
      await Vue.nextTick();
      jest.runOnlyPendingTimers();
      return document.activeElement.dataset.commentId;
    };

    it('focuses the first open one, not a resolved one the list folds', async () => {
      const shown = comment();
      const { vm, root } = await open({ items: [shown] });
      const resolved = comment({ resolved: true });
      const fresh = comment();
      vm.commentsStore.pending([resolved, fresh]);
      expect(await show(vm, root)).toBe(fresh._id);
    });

    it('focuses the newest first, as the list draws them', async () => {
      const { vm, root } = await open({ items: [comment()] });
      const older = comment();
      const newer = comment();
      vm.commentsStore.pending([older, newer]);
      expect(await show(vm, root)).toBe(newer._id);
    });

    it('focuses a new comment, never a reply the list draws in a thread', async () => {
      const { vm, root } = await open();
      const parent = comment();
      const reply = comment({ _parentComment: parent._id });
      vm.commentsStore.pending([reply, parent]);
      expect(await show(vm, root)).toBe(parent._id);
    });
  });

  it('closes through the right panel', async () => {
    const { vm, root } = await open();
    root.querySelector('.right-panel-shell__close').click();
    expect(vm.showComments()).toBe(false);
  });
});
