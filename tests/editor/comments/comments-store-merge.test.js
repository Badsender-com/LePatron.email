'use strict';

/**
 * The comments store (ADR 0020, P5): what a refresh brings from other users.
 * A reply or a deletion applies at the refresh; only new root comments wait
 * behind the pill. A comment the user is replying to or editing stays as it
 * is while that input is open.
 */

const { REFRESH_MS, comment, mount, settle } = require('./store-harness.js');

beforeEach(() => jest.useFakeTimers('legacy'));
afterEach(() => jest.useRealTimers());

async function openOn(items) {
  const mounted = mount({ items });
  mounted.isOpen(true);
  await settle();
  return mounted;
}

async function refreshWith(setItems, items) {
  setItems(items);
  jest.advanceTimersByTime(REFRESH_MS);
  await settle();
}

const ids = (list) => list.map((c) => c._id);

describe('the comments store, a refresh (ADR 0020, P5)', () => {
  describe('what other users changed', () => {
    it('shows a reply in its thread at the refresh', async () => {
      const { store, setItems } = await openOn([comment('c1')]);
      await refreshWith(setItems, [
        comment('c1'),
        comment('r1', { _parentComment: 'c1' }),
      ]);
      expect(ids(store.comments())).toEqual(['c1', 'r1']);
      expect(store.pendingCount()).toBe(0);
    });

    it('removes a deleted comment at the refresh', async () => {
      const { store, setItems } = await openOn([comment('c1'), comment('c2')]);
      await refreshWith(setItems, [comment('c2')]);
      expect(ids(store.comments())).toEqual(['c2']);
    });
  });

  describe('a comment the user is replying to or editing', () => {
    it('stays, with the reply being written, until the reply closes', async () => {
      const { store, setItems } = await openOn([comment('c1'), comment('c2')]);
      store.replyingTo(store.comments()[0]);
      store.draftText('Ma réponse');

      await refreshWith(setItems, [comment('c2')]);
      expect(ids(store.comments())).toEqual(['c1', 'c2']);
      expect(store.draftText()).toBe('Ma réponse');

      store.replyingTo(null);
      expect(ids(store.comments())).toEqual(['c2']);
    });

    it('keeps its version while it is edited, and takes the new one after', async () => {
      const { store, setItems } = await openOn([comment('c1')]);
      const edited = store.comments()[0];
      store.editingComment(edited);

      await refreshWith(setItems, [comment('c1', { text: 'Changé ailleurs' })]);
      expect(store.comments()[0]).toBe(edited);

      store.editingComment(null);
      expect(store.comments()[0].text).toBe('Changé ailleurs');
    });

    it('keeps the replies of a comment deleted while it is replied to', async () => {
      const { store, setItems } = await openOn([
        comment('c1'),
        comment('r1', { _parentComment: 'c1' }),
      ]);
      store.replyingTo(store.comments()[0]);
      await refreshWith(setItems, []);
      expect(ids(store.comments())).toEqual(['c1', 'r1']);

      store.replyingTo(null);
      expect(store.comments()).toEqual([]);
    });

    it('goes at « Afficher », and the reply to it closes', async () => {
      const { store, setItems } = await openOn([comment('c1')]);
      store.replyingTo(store.comments()[0]);
      await refreshWith(setItems, [comment('c2')]);
      expect(store.pendingCount()).toBe(1);

      store.showNew();
      expect(ids(store.comments())).toEqual(['c2']);
      expect(store.replyingTo()).toBe(null);
    });

    it('is the user’s own version once they saved it', async () => {
      const { store, setItems } = await openOn([comment('c1')]);
      store.editingComment(store.comments()[0]);
      await refreshWith(setItems, [comment('c1', { text: 'Changé ailleurs' })]);

      store.upsert(comment('c1', { text: 'Le mien' }));
      store.editingComment(null);
      expect(store.comments()[0].text).toBe('Le mien');
    });
  });

  describe('a comment sent', () => {
    it('keeps the target, so that the list still shows the comment', () => {
      const { store, selection } = mount();
      selection({ id: () => 'b1' });
      store.setTarget(null);
      store.draftText('Sur tout l’email');

      store.posted({ _id: 'n1', text: 'Sur tout l’email' });
      expect(store.target()).toBe(null);
      expect(store.draftText()).toBe('');
    });

    it('as a reply, closes the reply and leaves the target as chosen', () => {
      const { store, selection } = mount();
      selection({ id: () => 'b1' });
      store.setTarget(null);
      store.replyingTo(comment('c1'));

      store.posted({ _id: 'r1', _parentComment: 'c1', text: 'Oui' });
      expect(store.target()).toBe(null);
      expect(store.replyingTo()).toBe(null);
    });
  });

  describe('a comment unchanged', () => {
    it('keeps the object the server answered a post with, whatever its key order', async () => {
      const { store, setItems } = await openOn([]);
      const posted = store.upsert({
        updatedAt: '2026-11-30T10:00:00.000Z',
        severity: 'info',
        resolved: false,
        text: 'Commentaire m1',
        _id: 'm1',
      });
      await refreshWith(setItems, [
        comment('m1', { updatedAt: '2026-11-30T10:00:00.000Z' }),
      ]);
      expect(store.comments()[0]).toBe(posted);
    });

    it.each([
      ['resolved', true],
      ['severity', 'blocking'],
      ['decision', 'changes_requested'],
      ['text', 'Autre texte'],
      ['updatedAt', '2026-11-30T11:00:00.000Z'],
    ])('takes the new version when %s changed', async (field, value) => {
      const { store, setItems } = await openOn([comment('c1')]);
      await refreshWith(setItems, [comment('c1', { [field]: value })]);
      expect(store.comments()[0][field]).toBe(value);
    });
  });
});
