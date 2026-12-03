'use strict';

// Epic #1717, ticket #1719 — what a session is the moment it opens, before
// any tool changes it: the size it was opened at, nothing to lose, and the
// file it would save. The groups of the other tickets are in session.*.test.js.

const {
  createSession,
} = require('../../../packages/editor/src/js/image-editor/session');

const opened = (overrides = {}) =>
  createSession({
    width: 1200,
    height: 800,
    mimeType: 'image/jpeg',
    label: 'photo (2).jpg',
    ...overrides,
  });

describe('image editor session — as opened', () => {
  it('is the size of the image it was opened on', () => {
    expect(opened().state()).toMatchObject({ width: 1200, height: 800 });
  });

  it('has no change to lose', () => {
    expect(opened().isDirty()).toBe(false);
  });

  it('saves the image at its size, under its label', () => {
    expect(opened().output()).toMatchObject({
      width: 1200,
      height: 800,
      label: 'photo (2).jpg',
    });
  });

  it.each([
    ['image/jpeg', 'image/jpeg'],
    ['image/webp', 'image/webp'],
    ['image/png', 'image/png'],
  ])('keeps a %s a %s', (mimeType, expected) => {
    expect(opened({ mimeType }).output().mimeType).toBe(expected);
  });

  it.each(['image/bmp', 'image/avif', '', undefined])(
    'saves a PNG for the type %p, which may carry transparency',
    (mimeType) => {
      expect(opened({ mimeType }).output().mimeType).toBe('image/png');
    }
  );

  it('compresses a lossy format at 0.85 and leaves a PNG alone', () => {
    expect(opened({ mimeType: 'image/jpeg' }).output().quality).toBe(0.85);
    expect(opened({ mimeType: 'image/webp' }).output().quality).toBe(0.85);
    expect(opened({ mimeType: 'image/png' }).output().quality).toBeUndefined();
  });
});
