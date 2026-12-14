'use strict';

// What the comments panel writes (ADR 0020): each request, then the store,
// then a word to the user.

const {
  createCommentsActions,
} = require('../../../packages/editor/src/js/ext/comments/comments-actions.js');

function setup({
  answer = 'success',
  response = {},
  confirm = () => true,
  announce,
} = {}) {
  const calls = [];
  const notifier = { success: jest.fn(), error: jest.fn() };
  const store = {
    upsert: jest.fn(),
    remove: jest.fn(),
    start: jest.fn(),
    listLoaded: () => true,
  };
  const actions = createCommentsActions({
    ajax: (options) => {
      calls.push(options);
      options[answer](
        answer === 'success' ? response : { responseJSON: response }
      );
    },
    store,
    apiBaseUrl: '/api',
    mailingId: 'm1',
    notifier: () => notifier,
    t: (key) => key,
    confirm,
    ...(announce ? { announce } : {}),
  });
  return { actions, calls, notifier, store };
}

describe('the comments actions', () => {
  it('posts a comment, which the store takes as the server answered it', async () => {
    const { actions, calls, store, notifier } = setup({
      response: { _id: 'c1' },
    });
    await actions.create({ text: 'Hi' });
    expect(calls[0]).toMatchObject({
      url: '/api/mailings/m1/comments',
      method: 'POST',
    });
    expect(JSON.parse(calls[0].data)).toEqual({ text: 'Hi' });
    expect(store.upsert).toHaveBeenCalledWith({ _id: 'c1' });
    expect(notifier.success).toHaveBeenCalledWith('comments-created');
  });

  it('says a success where the panel shows it, the notifier saying it otherwise', async () => {
    const announce = jest.fn(() => true);
    const open = setup({ response: { _id: 'c1' }, announce });
    await open.actions.create({ text: 'Hi' });
    expect(announce).toHaveBeenCalledWith('comments-created');
    expect(open.notifier.success).not.toHaveBeenCalled();

    const closed = setup({ response: { _id: 'c2' }, announce: () => false });
    await closed.actions.create({ text: 'Hi' });
    expect(closed.notifier.success).toHaveBeenCalledWith('comments-created');
  });

  it('says why the server refused an approval, and rejects', async () => {
    const { actions, notifier, store } = setup({
      answer: 'error',
      response: { message: 'COMMENT_APPROVAL_BLOCKED' },
    });
    await expect(actions.create({ decision: 'approved' })).rejects.toBeTruthy();
    expect(notifier.error).toHaveBeenCalledWith('comments-approve-blocked');
    expect(store.upsert).not.toHaveBeenCalled();
  });

  it('says « Email approuvé » for an approval, not « Commentaire ajouté »', async () => {
    const { actions, notifier } = setup({ response: { _id: 'a1' } });
    await actions.create({ text: 'Bon pour envoi', decision: 'approved' });
    expect(notifier.success).toHaveBeenCalledWith('comments-approval-posted');
    expect(notifier.success).not.toHaveBeenCalledWith('comments-created');
  });

  it.each([
    ['COMMENT_APPROVAL_NO_REPLY', 'comments-approval-no-reply'],
    ['SOMETHING_ELSE', 'comments-create-error'],
  ])('says why the server refused a reply: %s', async (code, key) => {
    const { actions, notifier } = setup({
      answer: 'error',
      response: { message: code },
    });
    await expect(
      actions.create({ text: 'Ok', parentCommentId: 'a1' })
    ).rejects.toBeTruthy();
    expect(notifier.error).toHaveBeenCalledWith(key);
  });

  it.each([
    ['COMMENT_APPROVAL_FORBIDDEN', 'comments-approval-edit-forbidden'],
    ['SOMETHING_ELSE', 'comments-update-error'],
  ])('says why the server refused an edit: %s', async (code, key) => {
    const { actions, notifier } = setup({
      answer: 'error',
      response: { message: code },
    });
    await expect(
      actions.update({ _id: 'a1' }, 'Bon pour envoi')
    ).rejects.toBeTruthy();
    expect(notifier.error).toHaveBeenCalledWith(key);
  });

  it('asks before deleting, and deletes nothing when told no', async () => {
    const { actions, calls } = setup({ confirm: () => false });
    expect(await actions.remove({ _id: 'c1' })).toBe(false);
    expect(calls).toEqual([]);
  });

  it('says a withdrawn approval as such', async () => {
    const confirm = jest.fn(() => true);
    const { actions, notifier, store } = setup({ confirm });
    await actions.remove({ _id: 'a1', decision: 'approved' });
    expect(confirm).toHaveBeenCalledWith('comments-withdraw-confirm', {
      confirmLabel: 'confirm-dialog-remove',
    });
    expect(store.remove).toHaveBeenCalledWith('a1');
    expect(notifier.success).toHaveBeenCalledWith('comments-withdrawn');
  });

  it('puts an id into a URL only escaped', async () => {
    const { actions, calls } = setup();
    await actions.resolve({ _id: '../x?y' });
    expect(calls[0].url).toBe('/api/comments/..%2Fx%3Fy/resolve');
  });
});
