'use strict';

/**
 * The comments store (ADR 0020, P5): loads that overtake each other, and a
 * load or a refresh that fails.
 */

const {
  REFRESH_MS,
  answeredByHand,
  comment,
  mount,
  settle,
} = require('./store-harness.js');

beforeEach(() => jest.useFakeTimers('legacy'));
afterEach(() => jest.useRealTimers());

describe('the comments store, loading (ADR 0020, P5)', () => {
  describe('loads that overtake each other', () => {
    it('reopened during a load, keeps the newer answer and asks no more', async () => {
      const { store, api, isOpen } = mount();
      const calls = answeredByHand(api);
      isOpen(true);
      isOpen(false);
      isOpen(true);
      expect(calls).toHaveLength(2);

      calls[0].resolve([comment('old')]);
      await settle();
      calls[1].resolve([comment('c1'), comment('c2')]);
      await settle();

      expect(api.list.mock.calls.length).toBeLessThanOrEqual(2);
      expect(store.status()).toBe(2);
      expect(store.comments().map((c) => c._id)).toEqual(['c1', 'c2']);
    });

    it('ignores an older answer arriving after the newer one', async () => {
      const { store, api, isOpen } = mount();
      const calls = answeredByHand(api);
      isOpen(true);
      isOpen(false);
      isOpen(true);

      calls[1].resolve([comment('new')]);
      await settle();
      calls[0].resolve([comment('old')]);
      await settle();

      expect(api.list).toHaveBeenCalledTimes(2);
      expect(store.comments().map((c) => c._id)).toEqual(['new']);
    });

    it('loads again when the user changed the list while it loaded', async () => {
      const { store, api, isOpen } = mount();
      const calls = answeredByHand(api);
      isOpen(true);
      store.upsert(comment('mine'));
      calls[0].resolve([]);
      await settle();
      expect(calls).toHaveLength(2);

      calls[1].resolve([comment('mine')]);
      await settle();
      expect(api.list).toHaveBeenCalledTimes(2);
      expect(store.status()).toBe(1);
    });
  });

  describe('a load that fails', () => {
    it('is said by the panel alone, and never shows an empty list as loaded', async () => {
      const { store, api, isOpen } = mount();
      api.list.mockRejectedValue({ status: 500 });
      isOpen(true);
      await settle();
      expect(store.loadFailed()).toBe(true);
      expect(store.status()).toBe('error');
    });

    it('retried in the background, stays in error and never shows loading', async () => {
      const { store, api, isOpen } = mount();
      api.list.mockRejectedValue({ status: 500 });
      isOpen(true);
      await settle();
      const seen = [];
      const sub = store.status.subscribe((value) => seen.push(value));

      jest.advanceTimersByTime(REFRESH_MS);
      await settle();
      sub.dispose();

      expect(api.list).toHaveBeenCalledTimes(2);
      expect(seen).not.toContain('loading');
      expect(store.status()).toBe('error');
      expect(store.loadFailed()).toBe(true);
    });

    it('retried by hand, shows that it loads', async () => {
      const { store, api, isOpen } = mount();
      api.list.mockRejectedValueOnce({ status: 500 });
      isOpen(true);
      await settle();
      const answer = store.load();
      expect(store.status()).toBe('loading');
      await answer;
      expect(store.status()).toBe(0);
      expect(store.loadFailed()).toBe(false);
    });

    it('says the list no longer updates once a refresh is refused', async () => {
      const { store, api, isOpen } = mount({ items: [comment('c1')] });
      isOpen(true);
      await settle();
      expect(store.loadFailed()).toBe(false);

      api.list.mockRejectedValueOnce({ status: 403 });
      jest.advanceTimersByTime(REFRESH_MS);
      await settle();
      expect(store.loadFailed()).toBe(true);
      expect(store.status()).toBe(1);
      expect(store.comments().map((c) => c._id)).toEqual(['c1']);

      // Refused: nothing is asked again until the user retries.
      jest.advanceTimersByTime(REFRESH_MS);
      await settle();
      expect(api.list).toHaveBeenCalledTimes(2);
    });

    it('retried by hand after a refusal, refreshes again', async () => {
      const { store, api, isOpen, setItems } = mount({
        items: [comment('c1')],
      });
      isOpen(true);
      await settle();
      api.list.mockRejectedValueOnce({ status: 401 });
      jest.advanceTimersByTime(REFRESH_MS);
      await settle();

      await store.load();
      expect(store.loadFailed()).toBe(false);
      expect(store.status()).toBe(1);

      setItems([comment('c1'), comment('c2')]);
      jest.advanceTimersByTime(REFRESH_MS);
      await settle();
      expect(store.pendingCount()).toBe(1);
    });

    it('stays quiet when a refresh misses once for another reason', async () => {
      const { store, api, isOpen } = mount();
      isOpen(true);
      await settle();
      api.list.mockRejectedValueOnce({ status: 0 });
      jest.advanceTimersByTime(REFRESH_MS);
      await settle();
      expect(store.loadFailed()).toBe(false);
    });

    it('after a failed first load, a refresh loads the list, nothing behind the pill', async () => {
      const { store, api, isOpen, setItems } = mount();
      api.list.mockRejectedValueOnce({ status: 500 });
      isOpen(true);
      await settle();

      setItems([comment('c1'), comment('c2')]);
      jest.advanceTimersByTime(REFRESH_MS);
      await settle();
      expect(store.comments().map((c) => c._id)).toEqual(['c1', 'c2']);
      expect(store.pendingCount()).toBe(0);
      expect(store.status()).toBe(2);
      expect(store.loadFailed()).toBe(false);
    });
  });
});
