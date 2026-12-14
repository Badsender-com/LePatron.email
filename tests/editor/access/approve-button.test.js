/**
 * @jest-environment jsdom
 */

'use strict';

// "Approuver" shows from the capability the server sends with the current
// user, mailing.approve (ADR 0020): the reviewer and the admins, never from
// the role, and not from mailing.comment, which every role holds.

const $ = require('jquery');
const ko = require('knockout');
const Vue = require('vue/dist/vue.common');
const commentsLoader = require('../../../packages/editor/src/js/ext/badsender-comments.js');
const {
  capabilitiesOfRole,
} = require('../../../packages/shared/access/roles.js');
const {
  CommentsPanel,
} = require('../../../packages/editor/src/js/vue/components/comments/comments-panel.js');
const { fakeViewModel } = require('../quality/fake-view-model');

Vue.config.productionTip = false;
Vue.config.devtools = false;

function editorFor(role) {
  jest.useFakeTimers();
  jest.spyOn($, 'ajax').mockImplementation(() => $.Deferred().promise());
  const vm = fakeViewModel({ blocks: [] });
  vm.selectedBlock = ko.observable(null);
  vm.currentUser = ko.observable(
    role ? { capabilities: capabilitiesOfRole(role) } : null
  );
  commentsLoader({ metadata: { id: 'm1', groupId: 'g1' } })(vm);
  return vm;
}

// The comments panel, in Vue, over the editor's comments.
async function panelOf(vm, comments) {
  vm.t = (key) => key;
  vm.commentsStore.comments(comments);
  const el = document.createElement('div');
  document.body.appendChild(el);
  const app = new Vue({
    render: (h) => h(CommentsPanel, { props: { vm } }),
  }).$mount(el);
  await Vue.nextTick();
  return app.$el;
}

afterEach(() => {
  document.body.innerHTML = '';
  jest.clearAllTimers();
  jest.useRealTimers();
  jest.restoreAllMocks();
});

describe('the "Approuver" button', () => {
  it.each(['reviewer', 'company_admin', 'company_admin_tech', 'super_admin'])(
    'shows for a %s',
    (role) => {
      expect(editorFor(role).canPostDecision()).toBe(true);
    }
  );

  it.each(['writer', 'regular_user'])('stays hidden for a %s', (role) => {
    expect(editorFor(role).canPostDecision()).toBe(false);
  });

  it('stays hidden until the user is known', () => {
    expect(editorFor(null).canPostDecision()).toBe(false);
  });
});

describe('the unresolved counter of the editor', () => {
  const ITEMS = [];
  it('counts neither the replies nor the approvals, as the server does', async () => {
    const vm = editorFor('reviewer');
    $.ajax.mockImplementation((options) => {
      if (/\/comments$/.test(options.url)) options.success({ items: ITEMS });
      return $.Deferred().promise();
    });
    await vm.loadComments();
    vm.comments([
      { _id: 'c1', resolved: false, _parentComment: null, decision: null },
      { _id: 'c2', resolved: true, _parentComment: null, decision: null },
      { _id: 'r1', resolved: false, _parentComment: 'c1', decision: null },
      {
        _id: 'a1',
        resolved: false,
        _parentComment: null,
        decision: 'approved',
      },
    ]);
    expect(vm.unresolvedCommentCount()).toBe(1);
  });
});

describe('approving over an open blocking comment', () => {
  const blocking = (fields = {}) => ({
    _id: 'b1',
    resolved: false,
    _parentComment: null,
    severity: 'blocking',
    decision: null,
    ...fields,
  });

  it('is disabled while a root blocking comment is open', () => {
    const vm = editorFor('reviewer');
    vm.comments([blocking()]);
    expect(vm.hasOpenBlocking()).toBe(true);
  });

  it.each([
    ['resolved', { resolved: true }],
    ['a reply', { _parentComment: 'c0' }],
    ['an approval stored as blocking', { decision: 'approved' }],
  ])('is not held back by a blocking comment %s', (_label, fields) => {
    const vm = editorFor('reviewer');
    vm.comments([blocking(fields)]);
    expect(vm.hasOpenBlocking()).toBe(false);
  });

  it.each([
    ['COMMENT_APPROVAL_BLOCKED', 'comments-approve-blocked'],
    ['COMMENT_APPROVAL_FORBIDDEN', 'comments-approve-forbidden'],
    ['COMMENT_APPROVAL_NO_REPLY', 'comments-approval-no-reply'],
    ['SOMETHING_ELSE', 'comments-create-error'],
  ])('says why the server refused it: %s', (code, key) => {
    const vm = editorFor('reviewer');
    vm.t = (k) => k;
    vm.notifier = { error: jest.fn(), success: jest.fn() };
    $.ajax.mockImplementation((options) => {
      if (options.method === 'POST') {
        options.error({ responseJSON: { message: code } });
      }
      return $.Deferred().promise();
    });
    vm.createComment('approved');
    expect(vm.notifier.error).toHaveBeenCalledWith(key);
  });
});

describe('editing an approval', () => {
  const editorOf = (role) => {
    const vm = editorFor(role);
    vm.currentUser({ id: 'u1', capabilities: capabilitiesOfRole(role) });
    return vm;
  };
  const approval = { _id: 'a1', _author: 'u1', decision: 'approved' };
  const comment = { _id: 'c1', _author: 'u1', decision: null };

  it.each(['reviewer', 'company_admin', 'company_admin_tech', 'super_admin'])(
    'is offered to its author, a %s',
    (role) => {
      expect(editorOf(role).canEditComment(approval)).toBe(true);
    }
  );

  it.each(['writer', 'regular_user'])(
    'is not offered to its author, a %s who may no longer approve',
    (role) => {
      const vm = editorOf(role);
      expect(vm.canEditComment(approval)).toBe(false);
      expect(vm.canEditComment(comment)).toBe(true);
    }
  );

  it.each([
    ['reviewer', true],
    ['company_admin', true],
    ['company_admin_tech', true],
    ['super_admin', true],
    ['writer', false],
    ['regular_user', false],
  ])(
    'decides « Modifier » on the approval in the panel: a %s',
    async (role, offered) => {
      const vm = editorOf(role);
      const root = await panelOf(vm, [approval]);
      expect(Boolean(root.querySelector('.comment-approval__edit'))).toBe(
        offered
      );
    }
  );

  it('is offered to its author only', () => {
    const vm = editorOf('reviewer');
    expect(vm.canEditComment({ ...approval, _author: 'u2' })).toBe(false);
  });

  it.each([
    ['COMMENT_APPROVAL_FORBIDDEN', 'comments-approval-edit-forbidden'],
    ['SOMETHING_ELSE', 'comments-update-error'],
  ])('says why the server refused the change: %s', (code, key) => {
    const vm = editorOf('reviewer');
    vm.t = (k) => k;
    vm.notifier = { error: jest.fn(), success: jest.fn() };
    $.ajax.mockImplementation((options) => {
      if (options.method === 'PATCH') {
        options.error({ responseJSON: { message: code } });
      }
      return $.Deferred().promise();
    });
    vm.editComment(approval, 'Bon pour envoi', []);
    expect(vm.notifier.error).toHaveBeenCalledWith(key);
  });
});

describe('replying to an approval', () => {
  it('is not offered by the panel, nor resolving it', async () => {
    const vm = editorFor('reviewer');
    vm.currentUser({ id: 'u1', capabilities: capabilitiesOfRole('reviewer') });
    const root = await panelOf(vm, [
      { _id: 'a1', _author: 'u1', decision: 'approved', text: 'Ok' },
    ]);
    expect(root.querySelector('.comment-approval')).not.toBeNull();
    expect(root.querySelector('[aria-label="comments-reply"]')).toBeNull();
    expect(root.querySelector('[aria-label="comments-resolve"]')).toBeNull();
    expect(root.querySelector('[aria-label="comments-unresolve"]')).toBeNull();
  });
});
