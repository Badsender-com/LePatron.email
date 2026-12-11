'use strict';

// Epic #1717, ticket #1723 — a colour as every tool of the image editor takes
// it. The picker of the editor gives hex, and a native colour field gives hex
// too, but a colour set by a company or typed by a user may come as anything:
// the tools get one form, six lowercase hex digits (eight when the colour is not
// opaque), or nothing.

const {
  normalizeColor,
  isOpaque,
} = require('../../../packages/editor/src/js/image-editor/color');

describe('image editor colour — one form for every tool', () => {
  it.each([
    ['#ff0000', '#ff0000'],
    ['#FF0000', '#ff0000'],
    ['#f00', '#ff0000'],
    ['#AbC', '#aabbcc'],
    ['ff0000', '#ff0000'],
  ])('writes %s as %s', (given, expected) => {
    expect(normalizeColor(given)).toBe(expected);
  });

  it('keeps the opacity of a colour that is not opaque, as two more hex digits', () => {
    expect(normalizeColor('#ff000080')).toBe('#ff000080');
    expect(normalizeColor('rgba(255, 0, 0, 0.5)')).toBe('#ff000080');
    expect(normalizeColor('rgba(0, 128, 255, 0)')).toBe('#0080ff00');
  });

  it('leaves a colour that is opaque with six digits, whatever way it says so', () => {
    expect(normalizeColor('#ff0000ff')).toBe('#ff0000');
    expect(normalizeColor('rgba(255, 0, 0, 1)')).toBe('#ff0000');
  });

  it('knows whether a colour is opaque', () => {
    expect(isOpaque('#ff0000')).toBe(true);
    expect(isOpaque('#ff000080')).toBe(false);
    expect(isOpaque('#ff000000')).toBe(false);
  });

  it.each([
    ['rgb(0, 128, 255)', '#0080ff'],
    ['hsl(120, 100%, 50%)', '#00ff00'],
    ['white', '#ffffff'],
  ])('reads %s', (given, expected) => {
    expect(normalizeColor(given)).toBe(expected);
  });

  it.each(['', 'not a colour', '#12', '#gggggg', null, undefined, 42, {}])(
    'gives nothing for %p',
    (given) => {
      expect(normalizeColor(given)).toBeNull();
    }
  );
});
