'use strict';

// Epic #1717, ADR 0033 — free rotation. The base image can be turned by any
// angle, from the transform tool: the saved area grows to the smallest
// rectangle that holds the turned image, and what the image does not fill is
// transparent. The angle is one value that can be changed again and again, so
// it is worked out from the image as it was before it: turning to 12° then to
// 30° is turning to 30°, not turning by 42°. Anything else done to the image
// (a quarter turn, a mirror, a resize, a crop) makes the angle the new start.

const matrix = require('../../../packages/editor/src/js/image-editor/matrix');

const MODULE = '../../../packages/editor/src/js/image-editor/session';
const photo = () => ({
  width: 1200,
  height: 800,
  mimeType: 'image/png',
  label: 'photo.png',
});

describe('image editor session — tilting the base image', () => {
  let createSession;
  let session;

  beforeAll(() => {
    ({ createSession } = require(MODULE));
  });

  beforeEach(() => {
    session = createSession(photo());
  });

  it('starts straight', () => {
    expect(session.state().tilt).toBe(0);
  });

  it('grows the saved area to the smallest rectangle that holds the turned image', () => {
    session.setTilt(30);

    // 1200 x 800 turned by 30°: 1200·cos + 800·sin by 1200·sin + 800·cos
    expect(session.state()).toMatchObject({
      tilt: 30,
      width: 1439,
      height: 1293,
    });
  });

  it('keeps the middle of the image in the middle of the saved area', () => {
    session.setTilt(30);

    const { matrix: placed, width, height } = session.state();
    const [x, y] = matrix.apply(placed, [600, 400]);

    expect(x).toBeCloseTo(width / 2, 0);
    expect(y).toBeCloseTo(height / 2, 0);
  });

  it('does not grow for a quarter turn', () => {
    session.setTilt(90);

    expect(session.state()).toMatchObject({ width: 800, height: 1200 });
  });

  it('is one value: turning again starts from the image as it was', () => {
    session.setTilt(12);
    session.setTilt(30);

    const again = createSession(photo());
    again.setTilt(30);

    expect(session.state().width).toBe(again.state().width);
    expect(session.state().height).toBe(again.state().height);
    session.state().matrix.forEach((value, index) => {
      expect(value).toBeCloseTo(again.state().matrix[index], 6);
    });
  });

  it('gives back the image as it was when it is turned back to 0', () => {
    session.setTilt(30);
    session.setTilt(0);

    expect(session.state()).toMatchObject({
      tilt: 0,
      width: 1200,
      height: 800,
      matrix: [1, 0, 0, 1, 0, 0],
    });
    expect(session.isDirty()).toBe(false);
  });

  it('writes an angle between −180 and 180, and to a tenth of a degree', () => {
    session.setTilt(190);
    expect(session.state().tilt).toBe(-170);

    session.setTilt(12.345);
    expect(session.state().tilt).toBe(12.3);

    session.setTilt(-30);
    expect(session.state().tilt).toBe(-30);
  });

  it('refuses an angle that is not a number', () => {
    expect(() => session.setTilt(NaN)).toThrow(RangeError);
    expect(() => session.setTilt('twelve')).toThrow(RangeError);
  });

  it('is one step of the history, and no step when the angle is the same', () => {
    session.setTilt(30);
    session.setTilt(30);
    session.undo();

    expect(session.state()).toMatchObject({ tilt: 0, width: 1200 });
    expect(session.canUndo()).toBe(false);
    session.redo();
    expect(session.state().tilt).toBe(30);
  });

  it('makes the angle the new start when the image is turned a quarter', () => {
    session.setTilt(30);

    session.rotate(90);

    expect(session.state()).toMatchObject({
      tilt: 0,
      width: 1293,
      height: 1439,
    });
    // there is nothing to go back to: the tilt is part of the image now
    session.setTilt(0);
    expect(session.state()).toMatchObject({ width: 1293, height: 1439 });
  });

  it('makes the angle the new start for a mirror, a resize and a crop', () => {
    session.setTilt(30);
    session.mirror('x');
    expect(session.state().tilt).toBe(0);

    session.setTilt(10);
    session.resize({ width: 600 });
    expect(session.state().tilt).toBe(0);

    session.setTilt(10);
    session.startCrop({ ratio: 'free' });
    session.setCropRect({ x: 0, y: 0, width: 100, height: 100 });
    session.applyCrop();
    expect(session.state().tilt).toBe(0);
  });

  it('does not count as stretching the pixels', () => {
    session.setTilt(30);

    expect(session.warnings()).toEqual([]);
  });

  it('turns the layers with the image, about its middle, and by the same angle', () => {
    const disc = session.addEllipse({
      x: 500,
      y: 300,
      width: 200,
      height: 200,
      color: '#ff0000',
    });

    session.setTilt(30);

    // the middle of the image is the middle of the saved area, so what sat on
    // the middle stays on it, and turns
    const layer = session.layer(disc);
    expect(layer.x + layer.width / 2).toBeCloseTo(1439 / 2, 0);
    expect(layer.y + layer.height / 2).toBeCloseTo(1293 / 2, 0);
    expect(layer.rotation).toBe(30);
  });

  it('puts the layers back where they were when the angle is taken off', () => {
    const band = session.addRectangle({
      x: 100,
      y: 700,
      width: 1000,
      height: 80,
      color: '#000000',
    });

    session.setTilt(30);
    session.setTilt(0);

    expect(session.layer(band)).toMatchObject({
      x: 100,
      y: 700,
      width: 1000,
      height: 80,
      rotation: 0,
    });
  });

  it('keeps a layer added after the image was turned, when the angle changes', () => {
    session.setTilt(30);
    const badge = session.addEllipse({
      x: 0,
      y: 0,
      width: 100,
      height: 100,
      color: '#ff0000',
    });

    session.setTilt(0);

    expect(session.layerOrder()).toEqual([badge]);
    expect(session.layer(badge).rotation).toBeCloseTo(-30 + 360, 5);
  });

  it('follows a handle being dragged as one step: the angles it goes through are not each one to undo', () => {
    session.setTilt(5, { live: true });
    session.setTilt(12, { live: true });
    session.setTilt(30, { live: true });

    expect(session.state().tilt).toBe(30);
    session.undo();
    expect(session.state().tilt).toBe(0);
    expect(session.canUndo()).toBe(false);
  });

  it('starts a new step once something else was done, or the handle was let go', () => {
    session.setTilt(5, { live: true });
    session.setTilt(12, { live: true });
    session.setTilt(40);
    session.setTilt(50, { live: true });

    // the three steps: 5 to 12 (one drag), 40, and 50 (another drag)
    session.undo();
    expect(session.state().tilt).toBe(40);
    session.undo();
    expect(session.state().tilt).toBe(12);
    session.undo();
    expect(session.state().tilt).toBe(0);
  });
});
