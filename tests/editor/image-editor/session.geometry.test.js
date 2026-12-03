'use strict';

// Epic #1717 — ADR 0033. The model of an editing session: what resizing and
// cropping make of the saved size. Skipped until the tickets named below
// ship the model; see session.history.test.js.

const MODULE = '../../../packages/editor/src/js/image-editor/session';

const photo = () => ({
  width: 1200,
  height: 800,
  mimeType: 'image/jpeg',
  label: 'photo (2).jpg',
});

describe('image editor session — resize', () => {
  // Turned on by #1721 (resize, with the ratio locked by default)
  let createSession;
  let session;

  beforeAll(() => {
    ({ createSession } = require(MODULE));
  });

  beforeEach(() => {
    session = createSession(photo());
  });

  it('keeps the ratio by default: a new width gives the height', () => {
    session.resize({ width: 600 });

    expect(session.state()).toMatchObject({ width: 600, height: 400 });
  });

  it('keeps the ratio by default: a new height gives the width', () => {
    session.resize({ height: 200 });

    expect(session.state()).toMatchObject({ width: 300, height: 200 });
  });

  it('changes one side only once the ratio is unlocked', () => {
    session.setRatioLocked(false);
    session.resize({ width: 600 });

    expect(session.state()).toMatchObject({ width: 600, height: 800 });
  });

  it('caps the long side at 4,000 px, keeping the ratio, and says so', () => {
    session.resize({ width: 6000 });

    expect(session.state()).toMatchObject({ width: 4000, height: 2667 });
    expect(session.warnings()).toContain('size-capped');
  });

  it('warns without blocking when enlarging past the original size', () => {
    session.resize({ width: 1800 });

    expect(session.state()).toMatchObject({ width: 1800, height: 1200 });
    expect(session.warnings()).toContain('enlarging-past-original');
  });

  it('has no warning at the original size or below', () => {
    session.resize({ width: 1200 });
    expect(session.warnings()).toEqual([]);

    session.resize({ width: 600 });
    expect(session.warnings()).toEqual([]);
  });

  it('can be undone', () => {
    session.resize({ width: 600 });

    session.undo();

    expect(session.state()).toMatchObject({ width: 1200, height: 800 });
  });

  it('caps each side at 4,000 px once the ratio is unlocked too', () => {
    session.setRatioLocked(false);
    session.resize({ width: 6000 });

    expect(session.state()).toMatchObject({ width: 4000, height: 800 });
    expect(session.warnings()).toContain('size-capped');
  });

  it('lets the width lead when both sides are given with the ratio locked', () => {
    session.resize({ width: 600, height: 700 });

    expect(session.state()).toMatchObject({ width: 600, height: 400 });
  });

  it('rounds to whole pixels and keeps at least one', () => {
    session.setRatioLocked(false);

    session.resize({ width: 600.6, height: 0 });

    expect(session.state()).toMatchObject({ width: 601, height: 1 });
  });

  it('refuses a size that is not a number, and leaves no step behind', () => {
    expect(() => session.resize({ width: NaN })).toThrow(RangeError);
    expect(() => session.resize({})).toThrow(RangeError);
    expect(session.canUndo()).toBe(false);
  });

  it('forgets the cap warning with the next action', () => {
    session.resize({ width: 6000 });

    session.rotate(90);

    expect(session.warnings()).not.toContain('size-capped');
  });

  it('judges an enlargement against the image as it is turned', () => {
    // 1200 x 800 turned a quarter is 800 x 1200: that width is the original's
    // height, so 1200 is not an enlargement
    session.rotate(90);
    session.resize({ width: 800 });
    expect(session.warnings()).toEqual([]);

    session.resize({ width: 1000 });
    expect(session.warnings()).toContain('enlarging-past-original');
  });

  it('keeps the ratio it has now, not the original one', () => {
    session.setRatioLocked(false);
    session.resize({ width: 600 });
    session.setRatioLocked(true);

    session.resize({ height: 400 });

    expect(session.state()).toMatchObject({ width: 300, height: 400 });
  });
});

describe.skip('image editor session — resize, with layers', () => {
  // Turned on by #1727 (a rectangle or an ellipse), the first layer that has
  // a size to follow. Resizing has to carry every layer along.
  let createSession;
  let session;

  beforeAll(() => {
    ({ createSession } = require(MODULE));
  });

  beforeEach(() => {
    session = createSession(photo());
  });

  it('carries the layers along, in proportion', () => {
    const id = session.addRectangle({
      x: 100,
      y: 50,
      width: 200,
      height: 100,
      color: '#cc0000',
    });

    session.resize({ width: 600 });

    expect(session.layer(id)).toMatchObject({
      x: 50,
      y: 25,
      width: 100,
      height: 50,
    });
  });

  it('can be undone, layers included', () => {
    const id = session.addRectangle({
      x: 100,
      y: 50,
      width: 200,
      height: 100,
      color: '#cc0000',
    });
    session.resize({ width: 600 });

    session.undo();

    expect(session.state()).toMatchObject({ width: 1200, height: 800 });
    expect(session.layer(id)).toMatchObject({ x: 100, width: 200 });
  });
});

describe.skip('image editor session — crop', () => {
  // Turned on by #1722 (crop freely or to a preset ratio)
  let createSession;
  let session;

  beforeAll(() => {
    ({ createSession } = require(MODULE));
  });

  beforeEach(() => {
    session = createSession(photo());
  });

  it('offers free, 1:1, 4:3, 3:2 and 16:9, and no mistyped ratio', () => {
    expect(session.cropRatios()).toEqual(['free', '1:1', '4:3', '3:2', '16:9']);
  });

  it('starts a square crop as the largest centred square', () => {
    session.startCrop({ ratio: '1:1' });

    expect(session.state().crop).toMatchObject({
      x: 200,
      y: 0,
      width: 800,
      height: 800,
    });
  });

  it('starts a 16:9 crop at the full width', () => {
    session.startCrop({ ratio: '16:9' });

    expect(session.state().crop).toMatchObject({ width: 1200, height: 675 });
  });

  it('turns a ratio to portrait with the orientation switch', () => {
    session.startCrop({ ratio: '16:9' });
    session.setCropOrientation('portrait');

    expect(session.state().crop).toMatchObject({
      x: 375,
      y: 0,
      width: 450,
      height: 800,
    });
  });

  it('lets a free crop take any rectangle', () => {
    session.startCrop({ ratio: 'free' });
    session.setCropRect({ x: 10, y: 20, width: 300, height: 200 });

    expect(session.state().crop).toMatchObject({
      x: 10,
      y: 20,
      width: 300,
      height: 200,
    });
  });

  it('keeps the selection inside the image', () => {
    session.startCrop({ ratio: 'free' });
    session.setCropRect({ x: 1000, y: 0, width: 500, height: 500 });

    expect(session.state().crop).toMatchObject({ x: 700, width: 500 });
  });

  it('follows the ratio when a width is typed: the height is deduced', () => {
    session.startCrop({ ratio: '16:9' });
    session.setCropSize({ width: 640 });

    expect(session.state().crop).toMatchObject({ width: 640, height: 360 });
  });

  it('applies the crop as the new saved size, and can be undone', () => {
    session.startCrop({ ratio: '1:1' });
    session.applyCrop();

    expect(session.state()).toMatchObject({ width: 800, height: 800 });
    expect(session.state().crop).toBeNull();

    session.undo();
    expect(session.state()).toMatchObject({ width: 1200, height: 800 });
  });

  it('leaves the image as it was, and no step in the history, on cancel', () => {
    const before = session.state();

    session.startCrop({ ratio: '1:1' });
    session.cancelCrop();

    expect(session.state()).toEqual(before);
    expect(session.canUndo()).toBe(false);
  });
});
