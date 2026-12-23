'use strict';

// The badges of the panel rail (ADR 0020, decision 6): « Tester l'email » and
// the comments.

const ko = require('knockout');
const {
  railBadgeOf,
  railBadgeText,
  commentsBadgeOf,
  createCommentsBadge,
} = require('../../../packages/editor/src/js/ext/quality/rail-badge.js');

const DONE = {
  status: 'done',
  blockingCount: 0,
  issueCount: 0,
  ready: false,
  ranCount: 3,
  total: 3,
};

// Writes the key and its parameters, as the editor's t() would fill them.
const t = (key, params = {}) =>
  Object.keys(params).reduce((s, k) => s.replace(`__${k}__`, params[k]), key);

describe("the badge of « Tester l'email » in the panel rail", () => {
  it('says nothing before a run', () => {
    expect(railBadgeOf({ ...DONE, status: 'idle' })).toBeNull();
  });

  it('says nothing when every check is turned off: nothing was judged', () => {
    expect(railBadgeOf({ ...DONE, ranCount: 0, total: 0 })).toBeNull();
    expect(
      railBadgeOf({ ...DONE, status: 'stale', ranCount: 0, total: 0 })
    ).toBeNull();
  });

  it('counts in red all that is left to fix, once something blocks', () => {
    const badge = railBadgeOf({ ...DONE, blockingCount: 2, issueCount: 5 });
    expect(badge).toMatchObject({
      kind: 'blocking',
      count: 5,
      params: { count: 5, blocking: 2 },
      stale: false,
    });
    expect(badge.labelKey).toBe('panel-rail-blocking');
    expect(
      railBadgeOf({ ...DONE, blockingCount: 1, issueCount: 1 })
    ).toMatchObject({ labelKey: 'panel-rail-blocking-one' });
  });

  it('counts in yellow what is left to fix, nothing blocking', () => {
    expect(railBadgeOf({ ...DONE, issueCount: 3 })).toMatchObject({
      kind: 'warning',
      count: 3,
      params: { count: 3 },
    });
  });

  it('ticks a ready email', () => {
    expect(railBadgeOf({ ...DONE, ready: true })).toMatchObject({
      kind: 'ready',
      labelKey: 'panel-rail-ready',
    });
  });

  it("waits for the server's checks before saying anything else", () => {
    expect(railBadgeOf({ ...DONE, remoteStatus: 'running' })).toMatchObject({
      kind: 'running',
    });
    expect(
      railBadgeOf({ ...DONE, remoteStatus: 'running', issueCount: 1 })
    ).toMatchObject({ kind: 'warning' });
  });

  it('never ticks while a check could not run, and counts those', () => {
    expect(railBadgeOf({ ...DONE, ranCount: 1 })).toMatchObject({
      kind: 'incomplete',
      labelKey: 'panel-rail-not-run',
      params: { count: 2 },
    });
    expect(railBadgeOf({ ...DONE, ranCount: 2 })).toMatchObject({
      labelKey: 'panel-rail-not-run-one',
      params: { count: 1 },
    });
  });

  it('says it is running, whatever was found before', () => {
    expect(
      railBadgeOf({ ...DONE, status: 'running', blockingCount: 1 })
    ).toMatchObject({ kind: 'running', labelKey: 'Running…' });
  });

  // Decision A: after an edit, nothing is erased until the checks run again.
  describe('after an edit, until the checks run again', () => {
    const STALE = { ...DONE, status: 'stale' };

    it('keeps the red of the blocking findings, and their count in words', () => {
      expect(
        railBadgeOf({ ...STALE, blockingCount: 1, issueCount: 2 })
      ).toMatchObject({
        kind: 'blocking',
        stale: true,
        count: 2,
        labelKey: 'panel-rail-blocking-one',
      });
    });

    it('keeps the yellow of the issues to fix', () => {
      expect(railBadgeOf({ ...STALE, issueCount: 4 })).toMatchObject({
        kind: 'warning',
        stale: true,
        count: 4,
      });
    });

    it('no longer claims ready: the neutral look, to re-run', () => {
      expect(railBadgeOf({ ...STALE, ready: true })).toMatchObject({
        kind: 'stale',
        stale: true,
        labelKey: 'panel-rail-ready',
      });
    });

    it('keeps saying which checks could not run, in the neutral look', () => {
      expect(railBadgeOf({ ...STALE, ranCount: 2 })).toMatchObject({
        kind: 'stale',
        stale: true,
        labelKey: 'panel-rail-not-run-one',
      });
    });

    it('says the count, then that the results predate the last changes', () => {
      const badge = railBadgeOf({ ...STALE, blockingCount: 1 });
      expect(railBadgeText(t, badge)).toBe(
        'panel-rail-blocking-one · panel-rail-stale'
      );
    });
  });
});

describe('the words of a rail badge', () => {
  it('fills the label of a fresh badge', () => {
    expect(railBadgeText(t, railBadgeOf({ ...DONE, blockingCount: 3 }))).toBe(
      'panel-rail-blocking'
    );
    expect(railBadgeText(t, commentsBadgeOf(4))).toBe('panel-rail-unresolved');
  });

  it('says nothing without a badge', () => {
    expect(railBadgeText(t, null)).toBe('');
  });
});

describe('the badge of the comments in the panel rail', () => {
  it('says nothing without an unresolved comment', () => {
    expect(commentsBadgeOf(0)).toBeNull();
    expect(commentsBadgeOf(undefined)).toBeNull();
  });

  it('counts the unresolved comments with the accent', () => {
    expect(commentsBadgeOf(1)).toEqual({
      kind: 'volume',
      count: 1,
      labelKey: 'panel-rail-unresolved-one',
      params: { count: 1 },
    });
    expect(commentsBadgeOf(5)).toMatchObject({
      labelKey: 'panel-rail-unresolved',
      params: { count: 5 },
    });
  });

  it('follows the count, with its words and 99+ past 99', () => {
    const count = ko.observable(0);
    const badge = createCommentsBadge(ko, count, t);
    expect(badge()).toBeNull();

    count(2);
    expect(badge()).toMatchObject({
      shown: '2',
      text: 'panel-rail-unresolved',
    });

    count(120);
    expect(badge()).toMatchObject({ count: 120, shown: '99+' });
  });
});
