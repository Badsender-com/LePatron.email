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

describe('image editor session — edge cases of the history', () => {
  it('is still dirty once the history has forgotten how to go back to the opened image', () => {
    // 61 quarter turns: the 50 steps kept cannot undo the first 11, so there is
    // nothing left to undo while the image is not as it was opened. Counting
    // steps would say there is nothing to lose.
    const session = opened();
    for (let turn = 0; turn < 61; turn += 1) session.rotate(90);
    while (session.canUndo()) session.undo();

    expect(session.canUndo()).toBe(false);
    expect(session.isDirty()).toBe(true);
  });

  it('is not dirty after four quarter turns, which leave the image as it was', () => {
    const session = opened();
    for (let turn = 0; turn < 4; turn += 1) session.rotate(90);

    expect(session.isDirty()).toBe(false);
  });

  it('makes no step of a reset when there is nothing to go back from', () => {
    const session = opened();

    session.reset();

    expect(session.canUndo()).toBe(false);
  });

  it('refuses an angle that is not a quarter turn, and an unknown axis', () => {
    const session = opened();

    expect(() => session.rotate(45)).toThrow(RangeError);
    expect(() => session.mirror('z')).toThrow(RangeError);
    expect(session.canUndo()).toBe(false);
  });

  it('saves what the canvas has to draw: the size, the rotation and the flips', () => {
    const session = opened();
    session.rotate(90);
    session.mirror('x');

    expect(session.output()).toMatchObject({
      width: 800,
      height: 1200,
      rotation: 90,
      flipX: true,
      flipY: false,
    });
  });
});

describe('image editor session — where the image lands', () => {
  it('has the source at the origin, unstretched, as opened', () => {
    expect(opened().output().matrix).toEqual([1, 0, 0, 1, 0, 0]);
  });

  it('turns the 1200 x 800 source a quarter to the right', () => {
    const session = opened();
    session.rotate(90);

    expect(session.output().matrix).toEqual([0, 1, -1, 0, 800, 0]);
  });

  it('stretches it by the half when resized to 600 x 400', () => {
    const session = opened();
    session.resize({ width: 600 });

    expect(session.output().matrix).toEqual([0.5, 0, 0, 0.5, 0, 0]);
  });

  it('is not dirty once a resize is undone by the opposite one', () => {
    const session = opened();
    // 600 is exactly half; at 400 the height would be rounded to 267, and the
    // way back would give 801 pixels, which is no longer the opened image
    session.resize({ width: 600 });
    session.resize({ width: 1200 });

    expect(session.isDirty()).toBe(false);
  });
});
