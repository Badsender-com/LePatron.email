'use strict';

// The shapes a layer can be besides a rectangle and an ellipse (ADR 0033): the
// corners of what is drawn, in a box of `width` by `height`, from its top left.
// They are the box's own, so a shape is moved, resized and turned as any other.

// The kinds of layer that are a shape, in the order the tool offers them
const SHAPE_TYPES = ['rectangle', 'ellipse', 'line', 'arrow', 'star'];
// the kinds that are drawn as a polygon
const POLYGONS = ['arrow', 'star'];

const STAR_POINTS = 5;
// how deep the notches of the star go: the inner radius, in shares of the outer
const STAR_NOTCH = 0.4;
// the shaft of an arrow, in shares of its height
const SHAFT = 0.4;

/**
 * An arrow that points right: a shaft and a head as high as the box, no longer
 * than the box is high or half as long as it is.
 * @returns {number[]} x, y, x, y, ...
 */
function arrowPoints(width, height) {
  const head = Math.min(height, width / 2);
  const top = (height * (1 - SHAFT)) / 2;
  const bottom = height - top;
  const neck = width - head;
  return [0, top, neck, top, neck, 0, width, height / 2, neck, height, neck, bottom, 0, bottom];
}

/**
 * A star of five points that fills its box as an ellipse would, one point up.
 * @returns {number[]} x, y, x, y, ...
 */
function starPoints(width, height) {
  const points = [];
  for (let i = 0; i < STAR_POINTS * 2; i += 1) {
    const radius = i % 2 === 0 ? 1 : STAR_NOTCH;
    const angle = (Math.PI * i) / STAR_POINTS - Math.PI / 2;
    points.push(
      (width / 2) * (1 + radius * Math.cos(angle)),
      (height / 2) * (1 + radius * Math.sin(angle))
    );
  }
  return points;
}

/** The corners of a polygon shape, or null for the shapes that are not one. */
function pointsOf(type, width, height) {
  if (type === 'arrow') return arrowPoints(width, height);
  if (type === 'star') return starPoints(width, height);
  return null;
}

module.exports = { SHAPE_TYPES, POLYGONS, pointsOf };
