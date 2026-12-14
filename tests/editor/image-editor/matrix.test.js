'use strict';

// Epic #1717, ticket #1722 — where the source image lands in the saved one.
// The session keeps it as a matrix [a, b, c, d, e, f] taking a point (x, y) of
// the source to (a·x + c·y + e, b·x + d·y + f) of the saved image, so that
// rotating, mirroring, resizing and cropping combine in any order. The
// expected points below are worked by hand on a 1200 × 800 image.

const matrix = require('../../../packages/editor/src/js/image-editor/matrix');

const { IDENTITY, apply, then, quarterTurn, mirror, scale, translate } = matrix;

describe('image editor matrix — the operations', () => {
  it('leaves a point where it is', () => {
    expect(apply(IDENTITY, [30, 40])).toEqual([30, 40]);
  });

  it('turns a 1200 × 800 image a quarter to the right: the top-left corner goes to the top-right', () => {
    const turned = quarterTurn(IDENTITY, { width: 1200, height: 800 }, 1);

    expect(apply(turned, [0, 0])).toEqual([800, 0]);
    // the top-right corner goes to the bottom-right one
    expect(apply(turned, [1200, 0])).toEqual([800, 1200]);
    expect(apply(turned, [1200, 800])).toEqual([0, 1200]);
  });

  it('turns it a quarter to the left: the top-left corner goes to the bottom-left', () => {
    const turned = quarterTurn(IDENTITY, { width: 1200, height: 800 }, -1);

    expect(apply(turned, [0, 0])).toEqual([0, 1200]);
    expect(apply(turned, [1200, 0])).toEqual([0, 0]);
  });

  it('mirrors left to right, and top to bottom', () => {
    const size = { width: 1200, height: 800 };

    expect(apply(mirror(IDENTITY, size, 'x'), [100, 50])).toEqual([1100, 50]);
    expect(apply(mirror(IDENTITY, size, 'y'), [100, 50])).toEqual([100, 750]);
  });

  it('stretches from the top-left corner', () => {
    const stretched = scale(IDENTITY, 0.5, 2);

    expect(apply(stretched, [1200, 800])).toEqual([600, 1600]);
  });

  it('moves the image under the frame: cropping at (200, 50) puts that point at the corner', () => {
    expect(apply(translate(IDENTITY, -200, -50), [200, 50])).toEqual([0, 0]);
  });

  it('composes in the order the actions were made', () => {
    // turned a quarter to the right, then stretched to 400 × 600 (half in
    // both sides): the top-left corner of the source is at the top-right of
    // that, which is x = 400
    const turned = quarterTurn(IDENTITY, { width: 1200, height: 800 }, 1);
    const stretched = scale(turned, 0.5, 0.5);

    expect(apply(stretched, [0, 0])).toEqual([400, 0]);
    expect(then(turned, scale(IDENTITY, 0.5, 0.5))).toEqual(stretched);
  });

  it('turns a cropped image about its own middle, not the source', () => {
    // cropped to the 800 × 800 square at x = 200, then turned a quarter to
    // the right: the source point (200, 0), the square's top-left corner, goes
    // to the square's top-right one
    const cropped = translate(IDENTITY, -200, 0);
    const turned = quarterTurn(cropped, { width: 800, height: 800 }, 1);

    expect(apply(turned, [200, 0])).toEqual([800, 0]);
    expect(apply(turned, [1000, 800])).toEqual([0, 800]);
  });

  it('knows how much a matrix stretches, whatever its turn', () => {
    const turned = quarterTurn(
      scale(IDENTITY, 0.5, 0.25),
      { width: 600, height: 200 },
      1
    );

    expect(matrix.scaleOf(turned)).toEqual({ x: 0.5, y: 0.25 });
  });
});
