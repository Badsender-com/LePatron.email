'use strict';

const {
  SHAPE_TYPES,
  pointsOf,
} = require('../../../packages/editor/src/js/image-editor/shape-geometry');
const layers = require('../../../packages/editor/src/js/image-editor/layers');

describe('the shapes beyond a rectangle and an ellipse', () => {
  it('offers the four shapes, in order', () => {
    expect(SHAPE_TYPES).toEqual(['rectangle', 'ellipse', 'arrow', 'star']);
  });

  it('draws an arrow that points right, whose head is as high as the box', () => {
    const points = pointsOf('arrow', 200, 40);
    expect(points).toHaveLength(14);
    // the tip is in the middle of the right edge
    expect(points.slice(6, 8)).toEqual([200, 20]);
    // the head spans the whole height
    expect(points[5]).toBe(0);
    expect(points[9]).toBe(40);
  });

  it('keeps the head of a short arrow to half its length', () => {
    const points = pointsOf('arrow', 40, 100);
    expect(points[4]).toBe(20);
  });

  it('draws a star of five points inside its box, one point up', () => {
    const points = pointsOf('star', 100, 100);
    expect(points).toHaveLength(20);
    expect(points[0]).toBeCloseTo(50);
    expect(points[1]).toBeCloseTo(0);
    points.forEach((value) => {
      expect(value).toBeGreaterThanOrEqual(-1e-9);
      expect(value).toBeLessThanOrEqual(100 + 1e-9);
    });
  });

  it('has no points for the shapes that are not polygons', () => {
    expect(pointsOf('ellipse', 10, 10)).toBeNull();
    expect(pointsOf('rectangle', 10, 10)).toBeNull();
  });

  it('gives a new arrow or star no corners to round', () => {
    ['arrow', 'star'].forEach((type) => {
      const shape = layers.newShape('a', type, {
        x: 0,
        y: 0,
        width: 10,
        height: 5,
        color: '#000000',
      });
      expect(shape.corners).toBeUndefined();
      expect(shape.type).toBe(type);
    });
  });

  it('draws a star with as many points as it is asked for, five at first', () => {
    expect(pointsOf('star', 100, 100)).toHaveLength(20);
    expect(pointsOf('star', 100, 100, 8)).toHaveLength(32);
    const star = layers.newShape('a', 'star', {
      x: 0,
      y: 0,
      width: 10,
      height: 10,
      color: '#000000',
    });
    expect(star.points).toBe(5);
  });
});
