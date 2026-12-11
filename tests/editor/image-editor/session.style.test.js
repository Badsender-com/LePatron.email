'use strict';

// Epic #1717 — ADR 0033. The model of an editing session: corners, shadow,
// background and adjustments, and what they decide about the saved file.
// Skipped until the tickets named below ship the model; see
// session.history.test.js.

const MODULE = '../../../packages/editor/src/js/image-editor/session';

const photo = (overrides = {}) => ({
  width: 1200,
  height: 800,
  mimeType: 'image/jpeg',
  label: 'photo (2).jpg',
  ...overrides,
});

const BLACK_SHADOW = { color: '#000000', offsetX: 10, offsetY: 10, blur: 20 };

describe('image editor session — corners', () => {
  // Turned on by #1728 (corners rounded to a value in pixels)
  let createSession;
  let session;

  beforeAll(() => {
    ({ createSession } = require(MODULE));
  });

  beforeEach(() => {
    session = createSession(photo());
  });

  it('rounds the four corners of the base image with one value', () => {
    session.setCorners('base', 20);

    expect(session.state().base.corners).toEqual({
      topLeft: 20,
      topRight: 20,
      bottomRight: 20,
      bottomLeft: 20,
    });
  });

  it('rounds each corner on its own', () => {
    session.setCorners('base', {
      topLeft: 10,
      topRight: 0,
      bottomRight: 0,
      bottomLeft: 30,
    });

    expect(session.state().base.corners).toEqual({
      topLeft: 10,
      topRight: 0,
      bottomRight: 0,
      bottomLeft: 30,
    });
  });

  it('caps a radius at half the shortest side', () => {
    session.setCorners('base', 500);

    expect(session.state().base.corners.topLeft).toBe(400);
  });

  it('offers corners to the base image, images and rectangles only', () => {
    const rectangle = session.addRectangle({
      x: 0,
      y: 0,
      width: 100,
      height: 50,
      color: '#ff8800',
    });
    const ellipse = session.addEllipse({
      x: 0,
      y: 0,
      width: 100,
      height: 50,
      color: '#0088ff',
    });
    const text = session.addText({ text: 'Soldes', x: 0, y: 0 });

    expect(session.can('corners', 'base')).toBe(true);
    expect(session.can('corners', rectangle)).toBe(true);
    expect(session.can('corners', ellipse)).toBe(false);
    expect(session.can('corners', text)).toBe(false);
  });

  it('undoes a change of corners', () => {
    session.setCorners('base', 20);
    session.undo();

    expect(session.state().base.corners).toEqual({
      topLeft: 0,
      topRight: 0,
      bottomRight: 0,
      bottomLeft: 0,
    });
  });

  it('rounds the corners of a rectangle and of an added image, each with its own cap', () => {
    const rectangle = session.addRectangle({
      x: 0,
      y: 0,
      width: 100,
      height: 50,
      color: '#ff8800',
    });
    const logo = session.addImage({
      source: 'logo.png',
      x: 0,
      y: 0,
      width: 200,
      height: 80,
    });

    session.setCorners(rectangle, 10);
    session.setCorners(logo, 500);

    expect(session.layer(rectangle).corners).toEqual({
      topLeft: 10,
      topRight: 10,
      bottomRight: 10,
      bottomLeft: 10,
    });
    // half the shortest side of 200 x 80
    expect(session.layer(logo).corners.topLeft).toBe(40);
    expect(session.can('corners', logo)).toBe(true);
  });

  it('starts every shape and image with square corners', () => {
    const rectangle = session.addRectangle({
      x: 0,
      y: 0,
      width: 100,
      height: 50,
      color: '#ff8800',
    });

    expect(session.layer(rectangle).corners).toEqual({
      topLeft: 0,
      topRight: 0,
      bottomRight: 0,
      bottomLeft: 0,
    });
    expect(session.isDirty()).toBe(true);
  });

  it('changes one corner and leaves the others as they are', () => {
    session.setCorners('base', 20);

    session.setCorners('base', { topLeft: 50 });

    expect(session.state().base.corners).toEqual({
      topLeft: 50,
      topRight: 20,
      bottomRight: 20,
      bottomLeft: 20,
    });
  });

  it('refuses a radius that is not a number of pixels, and corners for what has none', () => {
    const text = session.addText({ text: 'A', x: 0, y: 0 });

    expect(() => session.setCorners('base', -5)).toThrow(RangeError);
    expect(() => session.setCorners('base', 'big')).toThrow(RangeError);
    expect(() => session.setCorners('base', { topLeft: NaN })).toThrow(
      RangeError
    );
    expect(() => session.setCorners(text, 10)).toThrow(RangeError);
    expect(() => session.setCorners('nope', 10)).toThrow(RangeError);
    expect(session.can('corners', 'nope')).toBe(false);
  });

  it('is a change that can be undone, and is no change when the radius is the same', () => {
    session.setCorners('base', 20);
    session.setCorners('base', 20);
    session.undo();

    expect(session.isDirty()).toBe(false);
    expect(session.canUndo()).toBe(false);
  });

  it('turns the corners with the image: a quarter turn to the right moves each one clockwise', () => {
    session.setCorners('base', {
      topLeft: 10,
      topRight: 20,
      bottomRight: 30,
      bottomLeft: 40,
    });

    session.rotate(90);

    expect(session.state().base.corners).toEqual({
      topLeft: 40,
      topRight: 10,
      bottomRight: 20,
      bottomLeft: 30,
    });
  });

  it('mirrors the corners with the image', () => {
    session.setCorners('base', {
      topLeft: 10,
      topRight: 20,
      bottomRight: 30,
      bottomLeft: 40,
    });

    session.mirror('x');
    expect(session.state().base.corners).toEqual({
      topLeft: 20,
      topRight: 10,
      bottomRight: 40,
      bottomLeft: 30,
    });

    // top to bottom, on what was already mirrored: the top pair and the
    // bottom pair change places
    session.mirror('y');
    expect(session.state().base.corners).toEqual({
      topLeft: 30,
      topRight: 40,
      bottomRight: 10,
      bottomLeft: 20,
    });
  });

  it('keeps the proportion of the corners when the image is resized', () => {
    session.setCorners('base', 40);

    session.resize({ width: 600 });

    expect(session.state().base.corners.topLeft).toBe(20);
  });

  it('keeps the cap when the image becomes smaller: a crop cannot leave a radius that does not fit', () => {
    session.setCorners('base', 400);

    session.startCrop({ ratio: 'free' });
    session.setCropRect({ x: 0, y: 0, width: 300, height: 200 });
    session.applyCrop();

    expect(session.state().base.corners.topLeft).toBe(100);
  });

  it('carries the corners of a layer with it when the image is resized', () => {
    const rectangle = session.addRectangle({
      x: 100,
      y: 100,
      width: 200,
      height: 100,
      color: '#ff8800',
    });
    session.setCorners(rectangle, 20);

    session.resize({ width: 600 });

    expect(session.layer(rectangle).corners.topLeft).toBe(10);
  });
});

describe('image editor session — saved format', () => {
  // Turned on by #1729 (transparency makes the saved copy a PNG). The
  // background case is turned on by #1731.
  let createSession;

  beforeAll(() => {
    ({ createSession } = require(MODULE));
  });

  it('keeps a JPEG a JPEG when nothing needs transparency', () => {
    const session = createSession(photo());
    session.rotate(90);

    expect(session.output()).toMatchObject({
      mimeType: 'image/jpeg',
      label: 'photo (2).jpg',
      changedForTransparency: false,
    });
  });

  it('saves a PNG, and renames the label, when rounded corners need transparency', () => {
    const session = createSession(photo());
    session.setCorners('base', 20);

    expect(session.output()).toMatchObject({
      mimeType: 'image/png',
      label: 'photo (2).png',
      changedForTransparency: true,
    });
  });

  it('saves a PNG when the image is turned by a free angle, whose corners are empty', () => {
    // turning by any angle (session.tilt.test.js) leaves transparent corners
    // in the grown saved area, as rounded corners do
    const session = createSession(photo());
    session.setTilt(12);

    expect(session.output()).toMatchObject({
      mimeType: 'image/png',
      label: 'photo (2).png',
      changedForTransparency: true,
    });
  });

  it('keeps a JPEG a JPEG for a quarter turn, which leaves nothing empty', () => {
    const session = createSession(photo());
    session.setTilt(90);

    expect(session.output()).toMatchObject({
      mimeType: 'image/jpeg',
      changedForTransparency: false,
    });
  });

  it('does the same for a WebP source', () => {
    const session = createSession(
      photo({ mimeType: 'image/webp', label: 'photo (2).webp' })
    );
    session.setCorners('base', 20);

    expect(session.output()).toMatchObject({
      mimeType: 'image/png',
      label: 'photo (2).png',
    });
  });

  it('keeps a PNG a PNG, without telling anyone it changed', () => {
    const session = createSession(
      photo({ mimeType: 'image/png', label: 'photo (2).png' })
    );
    session.setCorners('base', 20);

    expect(session.output()).toMatchObject({
      mimeType: 'image/png',
      label: 'photo (2).png',
      changedForTransparency: false,
    });
  });

  it('does not name the PNG for a JPEG that needs nothing: no quality, no change', () => {
    const jpeg = createSession(photo());
    const png = createSession(
      photo({ mimeType: 'image/png', label: 'photo (2).png' })
    );

    expect(jpeg.output().quality).toBeGreaterThan(0);
    expect(png.output().quality).toBeUndefined();
    expect(png.output().changedForTransparency).toBe(false);
  });

  it('drops the quality of a copy that became a PNG, which has none', () => {
    const session = createSession(photo());
    session.setCorners('base', 20);

    expect(session.output().quality).toBeUndefined();
  });

  it('goes back to a JPEG when the corners are square again, or the step is undone', () => {
    const session = createSession(photo());
    session.setCorners('base', 20);

    session.setCorners('base', 0);
    expect(session.output().mimeType).toBe('image/jpeg');

    session.setCorners('base', 20);
    session.undo();
    expect(session.output()).toMatchObject({
      mimeType: 'image/jpeg',
      changedForTransparency: false,
    });
  });

  it('keeps a JPEG for what only moves, mirrors, resizes or crops the image', () => {
    const session = createSession(photo());
    session.mirror('x');
    session.resize({ width: 600 });
    session.startCrop({ ratio: '1:1' });
    session.applyCrop();

    expect(session.output().mimeType).toBe('image/jpeg');
  });

  it('keeps a JPEG for layers, whatever their corners and shapes: they lie on the image', () => {
    const session = createSession(photo());
    const rectangle = session.addRectangle({
      x: 0,
      y: 0,
      width: 100,
      height: 50,
      color: '#ff8800',
    });
    session.setCorners(rectangle, 20);
    session.addEllipse({
      x: 0,
      y: 0,
      width: 100,
      height: 50,
      color: '#0088ff',
    });
    session.addText({ text: 'Soldes', x: 0, y: 0 });

    expect(session.output()).toMatchObject({
      mimeType: 'image/jpeg',
      changedForTransparency: false,
    });
  });

  it('stays a JPEG when a crop of a turned image lies wholly inside it', () => {
    // 1200 x 800 turned by 10° is saved as 1397 x 1010, with empty corners; the
    // middle of it is image all through
    const session = createSession(photo());
    session.setTilt(10);
    expect(session.output().mimeType).toBe('image/png');

    session.startCrop({ ratio: 'free' });
    session.setCropRect({ x: 450, y: 330, width: 500, height: 350 });
    session.applyCrop();

    expect(session.output()).toMatchObject({
      mimeType: 'image/jpeg',
      changedForTransparency: false,
    });
  });

  it('is a PNG when a crop goes past the image, and a JPEG again with a background to fill it', () => {
    const session = createSession(photo());
    session.startCrop({ ratio: 'free' });
    session.setCropRect({ x: -100, y: -50, width: 1400, height: 900 });
    session.applyCrop();

    expect(session.output()).toMatchObject({
      mimeType: 'image/png',
      label: 'photo (2).png',
      changedForTransparency: true,
    });

    session.setBackground('#ffffff');
    expect(session.output().mimeType).toBe('image/jpeg');
  });

  it('stays a JPEG for a crop that stays inside the image', () => {
    const session = createSession(photo());
    session.startCrop({ ratio: 'free' });
    session.setCropRect({ x: 100, y: 50, width: 500, height: 300 });
    session.applyCrop();

    expect(session.output().mimeType).toBe('image/jpeg');
  });

  it('is still a PNG when a crop of a turned image takes in an empty corner', () => {
    const session = createSession(photo());
    session.setTilt(10);

    session.startCrop({ ratio: 'free' });
    session.setCropRect({ x: 0, y: 0, width: 700, height: 500 });
    session.applyCrop();

    expect(session.output().mimeType).toBe('image/png');
  });

  it('puts the PNG extension on a label that has none, and on one that has another', () => {
    const bare = createSession(photo({ label: 'photo' }));
    bare.setCorners('base', 20);
    const upper = createSession(photo({ label: 'Photo (2).JPEG' }));
    upper.setCorners('base', 20);
    const dotted = createSession(photo({ label: 'a.b.photo.jpg' }));
    dotted.setCorners('base', 20);

    expect(bare.output().label).toBe('photo.png');
    expect(upper.output().label).toBe('Photo (2).png');
    expect(dotted.output().label).toBe('a.b.photo.png');
  });

  it('stays a JPEG when a background colour fills the rounded corners', () => {
    // Turned on by #1731 (a background colour behind a transparent image)
    const session = createSession(photo());
    session.setCorners('base', 20);
    session.setBackground('#ffffff');

    expect(session.output()).toMatchObject({
      mimeType: 'image/jpeg',
      label: 'photo (2).jpg',
      changedForTransparency: false,
    });
  });
});

describe('image editor session — background', () => {
  // Turned on by #1731 (a background colour behind a transparent image)
  let createSession;
  let session;

  beforeAll(() => {
    ({ createSession } = require(MODULE));
  });

  beforeEach(() => {
    session = createSession(photo());
  });

  it('starts with no background', () => {
    expect(session.state().background).toBeNull();
  });

  it('sets a background colour, written #rrggbb', () => {
    session.setBackground('#FFF');
    expect(session.state().background).toBe('#ffffff');

    session.setBackground('rgb(255, 136, 0)');
    expect(session.state().background).toBe('#ff8800');
  });

  it('takes the background off with none', () => {
    session.setBackground('#ff8800');

    session.setBackground(null);

    expect(session.state().background).toBeNull();
    expect(session.isDirty()).toBe(false);
  });

  it('refuses what is not a colour', () => {
    expect(() => session.setBackground('nope')).toThrow(RangeError);
    expect(() => session.setBackground(12)).toThrow(RangeError);
    expect(() => session.setBackground('')).toThrow(RangeError);
  });

  it('is one step of the history, and no step when the colour is the same', () => {
    session.setBackground('#ff8800');
    session.setBackground('#ff8800');

    session.undo();

    expect(session.state().background).toBeNull();
    expect(session.canUndo()).toBe(false);
    session.redo();
    expect(session.state().background).toBe('#ff8800');
  });

  it('is saved with the image, for the canvas to draw it under everything', () => {
    session.setBackground('#ff8800');

    expect(session.output().background).toBe('#ff8800');
  });

  it('keeps a JPEG a JPEG when it fills the corners of an image turned by an angle', () => {
    session.setTilt(12);
    expect(session.output().mimeType).toBe('image/png');

    session.setBackground('#ffffff');

    expect(session.output()).toMatchObject({
      mimeType: 'image/jpeg',
      label: 'photo (2).jpg',
      changedForTransparency: false,
    });
  });

  it('keeps a colour that is not opaque, and needs a PNG for what it leaves clear', () => {
    session.setCorners('base', 20);

    session.setBackground('rgba(255, 255, 255, 0.5)');

    expect(session.state().background).toBe('#ffffff80');
    expect(session.output()).toMatchObject({
      mimeType: 'image/png',
      changedForTransparency: true,
    });
  });

  it('keeps a JPEG with a background that is not opaque when nothing is empty', () => {
    session.setBackground('rgba(255, 255, 255, 0.5)');

    expect(session.output().mimeType).toBe('image/jpeg');
  });

  it('is a PNG again when the background is taken off, with the notice that goes with it', () => {
    session.setCorners('base', 20);
    session.setBackground('#ffffff');
    expect(session.output().mimeType).toBe('image/jpeg');

    session.setBackground(null);

    expect(session.output()).toMatchObject({
      mimeType: 'image/png',
      changedForTransparency: true,
    });
  });

  it('leaves a PNG source a PNG, as it was', () => {
    const png = createSession(
      photo({ mimeType: 'image/png', label: 'photo (2).png' })
    );
    png.setBackground('#ffffff');

    expect(png.output()).toMatchObject({
      mimeType: 'image/png',
      changedForTransparency: false,
    });
  });

  it('is kept by a quarter turn, a mirror, a resize and a crop', () => {
    session.setBackground('#ff8800');
    session.rotate(90);
    session.mirror('x');
    session.resize({ width: 600 });
    session.startCrop({ ratio: '1:1' });
    session.applyCrop();

    expect(session.state().background).toBe('#ff8800');
  });

  it('is put back by reset along with the rest', () => {
    session.setBackground('#ff8800');

    session.reset();

    expect(session.state().background).toBeNull();
  });
});

describe('image editor session — shadow and saved area', () => {
  // Turned on by #1730 (a drop shadow on a layer or on the base image)
  let createSession;
  let session;

  beforeAll(() => {
    ({ createSession } = require(MODULE));
  });

  beforeEach(() => {
    session = createSession(photo());
  });

  it('sets the colour, offsets and blur of a layer shadow', () => {
    const text = session.addText({ text: 'Soldes', x: 40, y: 720 });

    session.setShadow(text, BLACK_SHADOW);

    expect(session.layer(text).shadow).toEqual(BLACK_SHADOW);
  });

  it('removes a shadow', () => {
    const text = session.addText({ text: 'Soldes', x: 40, y: 720 });
    session.setShadow(text, BLACK_SHADOW);

    session.setShadow(text, null);

    expect(session.layer(text).shadow).toBeNull();
  });

  it('grows the saved area by the room the base image shadow takes', () => {
    session.setShadow('base', BLACK_SHADOW);

    const { width, height } = session.output();
    expect(width).toBeGreaterThan(1200);
    expect(height).toBeGreaterThan(800);
  });

  it('saves a PNG when the base image has a shadow, since the growth is transparent', () => {
    session.setShadow('base', BLACK_SHADOW);

    expect(session.output()).toMatchObject({
      mimeType: 'image/png',
      label: 'photo (2).png',
      changedForTransparency: true,
    });
  });

  it('leaves the saved area alone for the shadow of a layer', () => {
    const text = session.addText({ text: 'Soldes', x: 40, y: 720 });
    session.setShadow(text, BLACK_SHADOW);

    expect(session.output()).toMatchObject({
      width: 1200,
      height: 800,
      mimeType: 'image/jpeg',
    });
  });

  it('undoes a shadow, and the growth with it', () => {
    session.setShadow('base', BLACK_SHADOW);
    session.undo();

    expect(session.output()).toMatchObject({ width: 1200, height: 800 });
  });

  it('starts every layer and the base image with no shadow', () => {
    const rectangle = session.addRectangle({
      x: 0,
      y: 0,
      width: 100,
      height: 50,
      color: '#ff8800',
    });
    const logo = session.addImage({
      source: 'logo.png',
      x: 0,
      y: 0,
      width: 100,
      height: 50,
    });
    const text = session.addText({ text: 'A', x: 0, y: 0 });

    expect(session.state().base.shadow).toBeNull();
    [rectangle, logo, text].forEach((id) => {
      expect(session.layer(id).shadow).toBeNull();
    });
  });

  it('gives a shadow to the base image, an image, a shape and a text alike', () => {
    const ellipse = session.addEllipse({
      x: 0,
      y: 0,
      width: 100,
      height: 50,
      color: '#0088ff',
    });

    session.setShadow('base', BLACK_SHADOW);
    session.setShadow(ellipse, BLACK_SHADOW);

    expect(session.state().base.shadow).toEqual(BLACK_SHADOW);
    expect(session.layer(ellipse).shadow).toEqual(BLACK_SHADOW);
  });

  it('writes the colour as #rrggbb, and the offsets and blur in whole pixels', () => {
    const text = session.addText({ text: 'A', x: 0, y: 0 });

    session.setShadow(text, {
      color: 'rgb(255, 0, 0)',
      offsetX: 3.6,
      offsetY: -2.4,
      blur: 7.5,
    });

    expect(session.layer(text).shadow).toEqual({
      color: '#ff0000',
      offsetX: 4,
      offsetY: -2,
      blur: 8,
    });
  });

  it('refuses a shadow that is not one, and a shadow for what is not there', () => {
    const text = session.addText({ text: 'A', x: 0, y: 0 });

    expect(() =>
      session.setShadow(text, { ...BLACK_SHADOW, color: 'nope' })
    ).toThrow(RangeError);
    expect(() =>
      session.setShadow(text, { ...BLACK_SHADOW, blur: -1 })
    ).toThrow(RangeError);
    expect(() =>
      session.setShadow(text, { ...BLACK_SHADOW, offsetX: NaN })
    ).toThrow(RangeError);
    expect(() => session.setShadow(text, { color: '#000000' })).toThrow(
      RangeError
    );
    expect(() => session.setShadow('nope', BLACK_SHADOW)).toThrow(RangeError);
  });

  it('is one step of the history, and none when the shadow is the same', () => {
    const text = session.addText({ text: 'A', x: 0, y: 0 });
    session.setShadow(text, BLACK_SHADOW);
    session.setShadow(text, { ...BLACK_SHADOW });

    session.undo();

    expect(session.layer(text).shadow).toBeNull();
  });

  it('grows the saved area by the room the shadow takes on each side', () => {
    // a blur of 20 reaches 20 px past the edge, and an offset of 10 pushes the
    // room from the left and the top to the right and the bottom
    session.setShadow('base', BLACK_SHADOW);

    expect(session.output()).toMatchObject({
      width: 1240,
      height: 840,
      margin: { left: 10, top: 10, right: 30, bottom: 30 },
    });
  });

  it('takes no room for a shadow that stays under the image', () => {
    session.setShadow('base', {
      color: '#000000',
      offsetX: 0,
      offsetY: 0,
      blur: 0,
    });

    expect(session.output()).toMatchObject({
      width: 1200,
      height: 800,
      mimeType: 'image/jpeg',
    });
  });

  it('keeps a JPEG when a background colour fills the room the shadow takes', () => {
    session.setShadow('base', BLACK_SHADOW);
    session.setBackground('#ffffff');

    expect(session.output()).toMatchObject({
      width: 1240,
      mimeType: 'image/jpeg',
      changedForTransparency: false,
    });
  });

  it('is grown after the image is turned, cropped or resized, never before', () => {
    session.setShadow('base', BLACK_SHADOW);

    session.resize({ width: 600 });

    // the shadow grew with the image: blur 10, offset 5
    expect(session.state().base.shadow).toMatchObject({
      offsetX: 5,
      offsetY: 5,
      blur: 10,
    });
    expect(session.output()).toMatchObject({ width: 620, height: 420 });
  });

  it('grows a layer shadow with the layer when the image is resized', () => {
    const text = session.addText({ text: 'A', x: 0, y: 0 });
    session.setShadow(text, BLACK_SHADOW);

    session.resize({ width: 600 });

    expect(session.layer(text).shadow).toMatchObject({
      offsetX: 5,
      offsetY: 5,
      blur: 10,
    });
  });

  it('keeps the shadows where they are when the image is turned: the light does not move', () => {
    const text = session.addText({ text: 'A', x: 0, y: 0 });
    session.setShadow(text, BLACK_SHADOW);
    session.setShadow('base', BLACK_SHADOW);

    session.rotate(90);

    expect(session.layer(text).shadow).toEqual(BLACK_SHADOW);
    expect(session.state().base.shadow).toEqual(BLACK_SHADOW);
  });
});

describe('image editor session — adjustments', () => {
  // Turned on by #1732 (black and white, brightness and contrast)
  let createSession;
  let session;

  beforeAll(() => {
    ({ createSession } = require(MODULE));
  });

  beforeEach(() => {
    session = createSession(photo());
  });

  it('offers black and white, brightness and contrast, and nothing else', () => {
    expect(session.adjustmentNames()).toEqual([
      'grayscale',
      'brightness',
      'contrast',
    ]);
  });

  it('starts with no adjustment', () => {
    expect(session.state().adjustments).toEqual({
      grayscale: false,
      brightness: 0,
      contrast: 0,
    });
  });

  it('sets each adjustment', () => {
    session.setAdjustments({ grayscale: true, brightness: 0.2, contrast: 30 });

    expect(session.state().adjustments).toEqual({
      grayscale: true,
      brightness: 0.2,
      contrast: 30,
    });
  });

  it('resets the adjustments alone, leaving the rest of the edit', () => {
    session.rotate(90);
    session.setAdjustments({ grayscale: true, brightness: 0.2, contrast: 30 });

    session.resetAdjustments();

    expect(session.state().adjustments).toEqual({
      grayscale: false,
      brightness: 0,
      contrast: 0,
    });
    expect(session.state().rotation).toBe(90);
  });

  it('undoes an adjustment', () => {
    session.setAdjustments({ grayscale: true });
    session.undo();

    expect(session.state().adjustments.grayscale).toBe(false);
  });

  it('changes one adjustment and leaves the others as they are', () => {
    session.setAdjustments({ brightness: 0.2, contrast: 30 });

    session.setAdjustments({ grayscale: true });

    expect(session.state().adjustments).toEqual({
      grayscale: true,
      brightness: 0.2,
      contrast: 30,
    });
  });

  it('refuses an adjustment that does not exist, or a value that is out of range', () => {
    expect(() => session.setAdjustments({ blur: 5 })).toThrow(RangeError);
    expect(() => session.setAdjustments({ pixelate: 5 })).toThrow(RangeError);
    expect(() => session.setAdjustments({ invert: true })).toThrow(RangeError);
    expect(() => session.setAdjustments({ brightness: 1.5 })).toThrow(
      RangeError
    );
    expect(() => session.setAdjustments({ brightness: NaN })).toThrow(
      RangeError
    );
    expect(() => session.setAdjustments({ contrast: -101 })).toThrow(
      RangeError
    );
    expect(() => session.setAdjustments({ grayscale: 'yes' })).toThrow(
      RangeError
    );
  });

  it('is one step of the history, and none when nothing changes', () => {
    session.setAdjustments({ contrast: 30 });
    session.setAdjustments({ contrast: 30 });
    session.setAdjustments({});

    session.undo();

    expect(session.state().adjustments.contrast).toBe(0);
    expect(session.canUndo()).toBe(false);
  });

  it('follows a slider as it is dragged as one step: the values it goes through are not each one to undo', () => {
    session.setAdjustments({ brightness: 0.1 }, { live: true });
    session.setAdjustments({ brightness: 0.2 }, { live: true });
    session.setAdjustments({ brightness: 0.3 }, { live: true });

    expect(session.state().adjustments.brightness).toBe(0.3);
    session.undo();
    expect(session.state().adjustments.brightness).toBe(0);
    expect(session.canUndo()).toBe(false);
  });

  it('rounds what is typed, to a hundredth of the brightness and a whole contrast', () => {
    session.setAdjustments({ brightness: 0.12345, contrast: 29.6 });

    expect(session.state().adjustments).toMatchObject({
      brightness: 0.12,
      contrast: 30,
    });
  });

  it('resets the adjustments as one step that can be undone, and none when there is none', () => {
    session.resetAdjustments();
    expect(session.canUndo()).toBe(false);

    session.setAdjustments({ grayscale: true, contrast: 30 });
    session.resetAdjustments();
    session.undo();

    expect(session.state().adjustments).toEqual({
      grayscale: true,
      brightness: 0,
      contrast: 30,
    });
  });

  it('makes the image dirty, and is saved with it', () => {
    session.setAdjustments({ grayscale: true });

    expect(session.isDirty()).toBe(true);
    expect(session.output().adjustments.grayscale).toBe(true);
    session.undo();
    expect(session.isDirty()).toBe(false);
  });

  it('keeps the adjustments through a turn, a mirror, a resize and a crop, and a reset puts them back', () => {
    session.setAdjustments({ brightness: 0.2 });
    session.rotate(90);
    session.mirror('x');
    session.resize({ width: 600 });
    session.startCrop({ ratio: '1:1' });
    session.applyCrop();
    expect(session.state().adjustments.brightness).toBe(0.2);

    session.reset();

    expect(session.state().adjustments.brightness).toBe(0);
  });

  it('keeps a JPEG a JPEG: an adjustment leaves nothing empty', () => {
    session.setAdjustments({ grayscale: true, brightness: 0.2, contrast: 30 });

    expect(session.output()).toMatchObject({
      mimeType: 'image/jpeg',
      changedForTransparency: false,
    });
  });
});
