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

describe.skip('image editor session — corners', () => {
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
});

describe.skip('image editor session — saved format', () => {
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

describe.skip('image editor session — shadow and saved area', () => {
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
});

describe.skip('image editor session — adjustments', () => {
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
});
