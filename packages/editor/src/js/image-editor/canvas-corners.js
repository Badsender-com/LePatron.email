'use strict';

// Rounded corners on the canvas (ADR 0033): the path of a rounded frame, and
// the radii as Konva takes them. The radii are those of the session, in px of
// the saved image.

/**
 * Konva's own form of the four radii, for a node that rounds itself.
 * @param {{topLeft: number, topRight: number, bottomRight: number, bottomLeft: number}} corners
 * @returns {number[]}
 */
const radiiOf = (corners) => [
  corners.topLeft,
  corners.topRight,
  corners.bottomRight,
  corners.bottomLeft,
];

/**
 * Draws the path of a frame with rounded corners, for a clip: what is outside
 * it is not drawn, and the corners are left transparent.
 * @param {object} context a Konva context
 * @param {number} width
 * @param {number} height
 * @param {object} corners
 */
function framePath(context, width, height, corners) {
  const { topLeft, topRight, bottomRight, bottomLeft } = corners;
  context.beginPath();
  context.moveTo(topLeft, 0);
  context.lineTo(width - topRight, 0);
  context.arcTo(width, 0, width, topRight, topRight);
  context.lineTo(width, height - bottomRight);
  context.arcTo(width, height, width - bottomRight, height, bottomRight);
  context.lineTo(bottomLeft, height);
  context.arcTo(0, height, 0, height - bottomLeft, bottomLeft);
  context.lineTo(0, topLeft);
  context.arcTo(0, 0, topLeft, 0, topLeft);
  context.closePath();
}

module.exports = { radiiOf, framePath };
