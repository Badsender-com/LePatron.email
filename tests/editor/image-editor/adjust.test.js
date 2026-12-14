'use strict';

// Epic #1717, ticket #1732 — what black and white, brightness and contrast do to
// the pixels of the base image. Plain functions of the pixels of a canvas, so
// they are tested on a few pixels; how the result looks is checked in the
// running app.

const adjust = require('../../../packages/editor/src/js/image-editor/adjust');

const NONE = { grayscale: false, brightness: 0, contrast: 0 };
// two pixels of red, green, blue and alpha
const pixels = (...values) => new Uint8ClampedArray(values);

describe('image editor adjustments — the pixels', () => {
  it('knows when there is nothing to do', () => {
    expect(adjust.isNeutral(NONE)).toBe(true);
    expect(adjust.isNeutral({ ...NONE, grayscale: true })).toBe(false);
    expect(adjust.isNeutral({ ...NONE, brightness: 0.1 })).toBe(false);
    expect(adjust.isNeutral({ ...NONE, contrast: -5 })).toBe(false);
  });

  it('leaves the pixels alone with no adjustment', () => {
    const data = pixels(200, 100, 50, 255, 10, 20, 30, 255);

    adjust.apply(data, NONE);

    expect([...data]).toEqual([200, 100, 50, 255, 10, 20, 30, 255]);
  });

  it('turns a pixel to the grey of its light, the same on its three channels', () => {
    const data = pixels(255, 0, 0, 255, 0, 255, 0, 255, 0, 0, 255, 255);

    adjust.apply(data, { ...NONE, grayscale: true });

    // green weighs the most, then red, then blue
    const [red, green, blue] = [data[0], data[4], data[8]];
    expect(green).toBeGreaterThan(red);
    expect(red).toBeGreaterThan(blue);
    [0, 4, 8].forEach((at) => {
      expect(data[at]).toBe(data[at + 1]);
      expect(data[at]).toBe(data[at + 2]);
    });
  });

  it('keeps white and black as they are in black and white', () => {
    const data = pixels(255, 255, 255, 255, 0, 0, 0, 255);

    adjust.apply(data, { ...NONE, grayscale: true });

    expect([...data]).toEqual([255, 255, 255, 255, 0, 0, 0, 255]);
  });

  it('adds the brightness to each channel, up to 255 and down to 0', () => {
    const data = pixels(100, 200, 250, 255, 10, 20, 30, 255);

    adjust.apply(data, { ...NONE, brightness: 0.2 });

    // 0.2 of 255 is 51
    expect([...data]).toEqual([151, 251, 255, 255, 61, 71, 81, 255]);

    adjust.apply(data, { ...NONE, brightness: -1 });
    expect([...data].filter((_, i) => i % 4 !== 3)).toEqual(
      [...data].filter((_, i) => i % 4 !== 3).map(() => 0)
    );
  });

  it('spreads the values away from the middle grey with a positive contrast, and gathers them with a negative one', () => {
    const more = pixels(100, 100, 100, 255, 200, 200, 200, 255);
    const less = pixels(100, 100, 100, 255, 200, 200, 200, 255);

    adjust.apply(more, { ...NONE, contrast: 50 });
    adjust.apply(less, { ...NONE, contrast: -50 });

    expect(more[0]).toBeLessThan(100);
    expect(more[4]).toBeGreaterThan(200);
    expect(less[0]).toBeGreaterThan(100);
    expect(less[4]).toBeLessThan(200);
  });

  it('leaves the middle grey where it is, whatever the contrast', () => {
    const data = pixels(128, 128, 128, 255);

    adjust.apply(data, { ...NONE, contrast: 80 });

    expect(Math.abs(data[0] - 128)).toBeLessThanOrEqual(1);
  });

  it('never touches the transparency', () => {
    const data = pixels(100, 100, 100, 0, 100, 100, 100, 128);

    adjust.apply(data, { grayscale: true, brightness: 0.5, contrast: 40 });

    expect(data[3]).toBe(0);
    expect(data[7]).toBe(128);
  });
});
