'use strict';

// Epic #1717 — ADR 0033. The model of an editing session: what resizing and
// cropping make of the saved size. Skipped until the tickets named below
// ship the model; see session.history.test.js.

const {
  apply: applyMatrix,
} = require('../../../packages/editor/src/js/image-editor/matrix');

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

describe('image editor session — resize, with layers', () => {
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

describe('image editor session — crop', () => {
  // Turned on by #1722 (crop freely or to a preset ratio)
  let createSession;
  let session;

  beforeAll(() => {
    ({ createSession } = require(MODULE));
  });

  beforeEach(() => {
    session = createSession(photo());
  });

  it('offers free, 1:1, 4:3, 3:2, 16:9, and the banners 2:1 and 3:1', () => {
    expect(session.cropRatios()).toEqual([
      'free',
      '1:1',
      '4:3',
      '3:2',
      '16:9',
      '2:1',
      '3:1',
    ]);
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

  it('lets the selection go past the image, to take in what is empty', () => {
    session.startCrop({ ratio: 'free' });
    session.setCropRect({ x: -100, y: -50, width: 1400, height: 900 });

    expect(session.state().crop).toMatchObject({
      x: -100,
      y: -50,
      width: 1400,
      height: 900,
    });
  });

  it('keeps at least a pixel of the image in the selection', () => {
    session.startCrop({ ratio: 'free' });

    session.setCropRect({ x: 5000, y: 0, width: 500, height: 500 });
    expect(session.state().crop).toMatchObject({ x: 1199, width: 500 });

    session.setCropRect({ x: -900, y: -900, width: 500, height: 500 });
    expect(session.state().crop).toMatchObject({ x: -499, y: -499 });
  });

  it('does not make an image larger than the ceiling', () => {
    session.startCrop({ ratio: 'free' });

    session.setCropRect({ x: 0, y: 0, width: 9000, height: 9000 });

    expect(session.state().crop).toMatchObject({ width: 4000, height: 4000 });
  });

  it('gives a ratio crop the room it asks for, past the image too', () => {
    session.startCrop({ ratio: '1:1' });

    session.setCropSize({ width: 2000 });

    expect(session.state().crop).toMatchObject({ width: 2000, height: 2000 });
  });

  it('applies a crop that goes past the image: the saved image is larger, the image placed in it', () => {
    session.startCrop({ ratio: 'free' });
    session.setCropRect({ x: -100, y: -50, width: 1400, height: 900 });

    session.applyCrop();

    const state = session.state();
    expect(state).toMatchObject({ width: 1400, height: 900 });
    // the top-left corner of the image is 100 px in, and 50 px down
    expect(applyMatrix(state.matrix, [0, 0])).toEqual([100, 50]);
  });

  it('moves the layers into a crop that goes past the image', () => {
    const text = session.addText({ text: 'A', x: 10, y: 10 });
    session.startCrop({ ratio: 'free' });
    session.setCropRect({ x: -100, y: -50, width: 1400, height: 900 });

    session.applyCrop();

    expect(session.layer(text)).toMatchObject({ x: 110, y: 60 });
  });

  it('can be undone, the image as it was', () => {
    session.startCrop({ ratio: 'free' });
    session.setCropRect({ x: -100, y: -50, width: 1400, height: 900 });
    session.applyCrop();

    session.undo();

    expect(session.state()).toMatchObject({ width: 1200, height: 800 });
    expect(session.state().matrix).toEqual([1, 0, 0, 1, 0, 0]);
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

describe('image editor session — crop, with the rest of the editing', () => {
  // Turned on by #1722 (crop freely or to a preset ratio)
  let createSession;
  let session;
  const {
    apply,
  } = require('../../../packages/editor/src/js/image-editor/matrix');

  beforeAll(() => {
    ({ createSession } = require(MODULE));
  });

  beforeEach(() => {
    session = createSession(photo());
  });

  it('takes a ratio of the user, and refuses what is not one', () => {
    session.startCrop({ ratio: '19:9' });
    expect(session.state().crop.ratio).toBe('19:9');

    expect(() => session.startCrop({ ratio: 'wide' })).toThrow(RangeError);
    expect(() => session.startCrop({ ratio: '0:9' })).toThrow(RangeError);
  });

  it('turns a cropped image about its own middle', () => {
    session.startCrop({ ratio: '1:1' });
    session.applyCrop();

    session.rotate(90);

    // the square's top-left corner, the source point (200, 0), is now at its
    // top-right one
    expect(session.state()).toMatchObject({ width: 800, height: 800 });
    expect(apply(session.output().matrix, [200, 0])).toEqual([800, 0]);
  });

  it('crops an image that was turned, in the saved image as it is seen', () => {
    session.rotate(90);

    session.startCrop({ ratio: '1:1' });
    session.applyCrop();

    // 800 x 1200 as it is seen: the square is the 800 x 800 one in its middle
    expect(session.state()).toMatchObject({ width: 800, height: 800 });
    expect(apply(session.output().matrix, [0, 0])).toEqual([800, -200]);
  });

  it('drops the selection when something else changes the image', () => {
    session.startCrop({ ratio: '1:1' });

    session.rotate(90);

    expect(session.state().crop).toBeNull();
  });

  it('drops the selection with an undo, and the undo is the previous action', () => {
    session.rotate(90);
    session.startCrop({ ratio: 'free' });

    session.undo();

    expect(session.state().crop).toBeNull();
    expect(session.state().rotation).toBe(0);
  });

  it('is no step to crop to the whole image', () => {
    session.startCrop({ ratio: 'free' });

    session.applyCrop();

    expect(session.canUndo()).toBe(false);
    expect(session.state().crop).toBeNull();
  });

  it('keeps the ratio of the selection whatever the rectangle it is given', () => {
    session.startCrop({ ratio: '16:9' });

    session.setCropRect({ x: 0, y: 0, width: 640, height: 100 });

    expect(session.state().crop).toMatchObject({ width: 640, height: 360 });
  });

  it('deduces the width from a typed height when the ratio is kept', () => {
    session.startCrop({ ratio: '16:9' });

    session.setCropSize({ height: 360 });

    expect(session.state().crop).toMatchObject({ width: 640, height: 360 });
  });

  it('never makes a selection larger than an image can be, nor smaller than a pixel', () => {
    session.startCrop({ ratio: 'free' });

    session.setCropRect({ x: -50, y: -50, width: 5000, height: 0 });

    expect(session.state().crop).toMatchObject({
      x: -50,
      y: -0,
      width: 4000,
      height: 1,
    });
  });

  it('keeps a 16:9 selection inside a narrow image', () => {
    session.rotate(90);

    session.startCrop({ ratio: '16:9' });

    // 800 x 1200: the widest 16:9 is the full width
    expect(session.state().crop).toMatchObject({ width: 800, height: 450 });
  });

  it('keeps the orientation when the ratio is changed', () => {
    session.startCrop({ ratio: '16:9' });
    session.setCropOrientation('portrait');

    session.startCrop({ ratio: '4:3', orientation: 'portrait' });

    expect(session.state().crop).toMatchObject({
      orientation: 'portrait',
      width: 600,
      height: 800,
    });
  });

  it('judges an enlargement by how the pixels are stretched, not by the size', () => {
    // 600 x 400 is smaller than the image, but 1200 x 800 from it is twice
    // its pixels
    session.startCrop({ ratio: 'free' });
    session.setCropRect({ x: 0, y: 0, width: 600, height: 400 });
    session.applyCrop();
    expect(session.warnings()).toEqual([]);

    session.resize({ width: 1200 });

    expect(session.warnings()).toContain('enlarging-past-original');
  });
});

describe('image editor crop — the ceiling and the least of a selection', () => {
  const crop = require('../../../packages/editor/src/js/image-editor/crop');
  const free = { ratio: 'free', orientation: 'landscape' };

  it('lets the selection of an image larger than the ceiling keep all of it', () => {
    const frame = { width: 6000, height: 4000 };

    expect(
      crop.fit(frame, free, { x: 0, y: 100, width: 6000, height: 3900 })
    ).toEqual({ x: 0, y: 100, width: 6000, height: 3900 });
  });

  it('still holds a selection that goes past a smaller image to the ceiling', () => {
    const frame = { width: 1200, height: 800 };

    expect(
      crop.fit(frame, free, { x: 0, y: 0, width: 9000, height: 800 }).width
    ).toBe(4000);
  });

  it('gives a ratio typed, however extreme, a pixel at least each way', () => {
    const frame = { width: 400, height: 300 };

    expect(crop.largestCentred(frame, '999:1', 'landscape')).toMatchObject({
      width: 400,
      height: 1,
    });
    expect(crop.largestCentred(frame, '1:999', 'landscape')).toMatchObject({
      width: 1,
      height: 300,
    });
  });
});
