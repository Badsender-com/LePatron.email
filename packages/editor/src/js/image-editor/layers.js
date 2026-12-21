'use strict';

// The layers stacked above the base image (ADR 0033): what a layer is, and
// where it goes when the base image under it is turned, mirrored, resized or
// cropped. Plain functions of plain data, no canvas, so that the session and
// its tests share one answer. A layer lives in the coordinates of the saved
// image, and follows every action done to it.
//
// A layer is a box (x, y, width, height) turned about its middle by `rotation`
// (a multiple of 90). A text has no height of its own: how tall it is depends
// on the font, which only the canvas knows. The canvas tells the session what
// it measured (`measured`, by layer id), and until it has, a text is estimated.

const matrix = require('./matrix');
const corners = require('./corners');
const shadow = require('./shadow');

// The distance between two lines of a text, in font sizes; the canvas uses it
const LINE_HEIGHT = 1.2;
// A character is about this wide, in font sizes: only for a text not yet drawn
const CHARACTER_WIDTH = 0.55;

const TEXT_DEFAULTS = Object.freeze({
  fontSize: 48,
  color: '#000000',
  bold: false,
  italic: false,
  align: 'left',
  fontFamily: 'Arial',
  // a text takes the room it needs, until its box is given a width and a height,
  // in which it wraps and is aligned: a null is the room its words need
  width: null,
  height: null,
  wrap: false,
  verticalAlign: 'top',
  // the distance between two lines, in font sizes, and between two letters, in
  // px; the words underlined or not; an outline round the letters, or none
  lineHeight: LINE_HEIGHT,
  letterSpacing: 0,
  underline: false,
  stroke: null,
  rotation: 0,
});

// What every layer has, whatever it is: how much of it shows (1 all, 0 none),
// whether it is held in place, and the name its user gave it, if any
const { STAR_POINTS } = require('./shape-geometry');
const COMMON = Object.freeze({ opacity: 1, locked: false, name: '' });

const modulo = (value, by) => ((value % by) + by) % by;

// What a text takes before it has been drawn
function estimate(layer) {
  const lines = String(layer.text).split('\n');
  const longest = Math.max(...lines.map((line) => line.length), 1);
  const width = longest * layer.fontSize * CHARACTER_WIDTH;
  const wrapped =
    layer.width == null ? lines.length : Math.ceil(width / layer.width);
  return {
    width,
    height:
      Math.max(wrapped, lines.length) *
      layer.fontSize *
      (layer.lineHeight || LINE_HEIGHT),
  };
}

/**
 * The box of a layer, before its rotation.
 * @param {object} layer
 * @param {Object<string, {width: number, height: number}>} [measured]
 */
function boxOf(layer, measured = {}) {
  if (layer.type !== 'text') {
    return { x: layer.x, y: layer.y, width: layer.width, height: layer.height };
  }
  const known = measured[layer.id] || {};
  const guess = estimate(layer);
  return {
    x: layer.x,
    y: layer.y,
    width: layer.width != null ? layer.width : known.width || guess.width,
    height:
      layer.height != null ? layer.height : known.height || guess.height,
  };
}

const middleOf = (box) => [box.x + box.width / 2, box.y + box.height / 2];

// The layer with the middle of a box of the given size at a point
function centredAt(layer, { width, height }, [x, y], patch = {}) {
  return { ...layer, ...patch, x: x - width / 2, y: y - height / 2 };
}

/**
 * A new text, with what the caller did not say taken from the defaults.
 * @param {string} id
 * @param {{text: string, x: number, y: number}} options
 */
function newText(id, { text, x, y, ...style }) {
  return {
    id,
    type: 'text',
    visible: true,
    text,
    x,
    y,
    ...COMMON,
    ...TEXT_DEFAULTS,
    ...style,
    shadow: null,
  };
}

/**
 * A new image, another picture laid over the base image. `source` names the
 * picture, which the canvas holds: a layer is data, and a picture is not.
 * @param {string} id
 * @param {{source: string, label?: string, x: number, y: number, width: number, height: number}} options
 */
function newImage(id, { source, label = '', x, y, width, height }) {
  return {
    id,
    type: 'image',
    ...COMMON,
    visible: true,
    source,
    label,
    x,
    y,
    width,
    height,
    rotation: 0,
    corners: corners.square(),
    shadow: null,
  };
}

/**
 * A new shape: a rectangle, an ellipse, an arrow or a star of one colour, in a box.
 * @param {string} id
 * @param {'rectangle'|'ellipse'|'arrow'|'star'} type
 * @param {{x: number, y: number, width: number, height: number, color: string}} options
 */
function newShape(id, type, { x, y, width, height, color }) {
  const shape = {
    id,
    type,
    ...COMMON,
    visible: true,
    x,
    y,
    width,
    height,
    color,
    rotation: 0,
    shadow: null,
    stroke: null,
  };
  // only a rectangle has corners to round, and only a star has points to count
  if (type === 'rectangle') return { ...shape, corners: corners.square() };
  if (type === 'star') return { ...shape, points: STAR_POINTS };
  return shape;
}

/**
 * The smallest upright rectangle that holds a layer, turned as it is: what a
 * user sees of it, and what is aligned.
 * @returns {{left: number, top: number, right: number, bottom: number}}
 */
function boundsOf(layer, measured) {
  const box = boxOf(layer, measured);
  const [cx, cy] = middleOf(box);
  const radians = ((layer.rotation || 0) * Math.PI) / 180;
  const cos = Math.abs(Math.cos(radians));
  const sin = Math.abs(Math.sin(radians));
  const width = box.width * cos + box.height * sin;
  const height = box.width * sin + box.height * cos;
  return {
    left: cx - width / 2,
    top: cy - height / 2,
    right: cx + width / 2,
    bottom: cy + height / 2,
  };
}

const EDGES = ['left', 'center', 'right', 'top', 'middle', 'bottom'];

/**
 * How far each layer moves to be aligned on an edge, in px: to the edge of the
 * whole they make, or of the image when `within` is given.
 * @param {object[]} picked the layers to align
 * @param {'left'|'center'|'right'|'top'|'middle'|'bottom'} edge
 * @param {{width: number, height: number}} [within] the image, when it is what
 *   they are aligned to
 * @returns {Object<string, {dx: number, dy: number}>} by layer id
 */
function alignment(picked, edge, within, measured) {
  const bounds = picked.map((layer) => boundsOf(layer, measured));
  const frame = within
    ? { left: 0, top: 0, right: within.width, bottom: within.height }
    : {
        left: Math.min(...bounds.map((b) => b.left)),
        top: Math.min(...bounds.map((b) => b.top)),
        right: Math.max(...bounds.map((b) => b.right)),
        bottom: Math.max(...bounds.map((b) => b.bottom)),
      };
  const moves = {};
  picked.forEach((layer, index) => {
    const b = bounds[index];
    const target = {
      left: [frame.left - b.left, 0],
      center: [(frame.left + frame.right) / 2 - (b.left + b.right) / 2, 0],
      right: [frame.right - b.right, 0],
      top: [0, frame.top - b.top],
      middle: [0, (frame.top + frame.bottom) / 2 - (b.top + b.bottom) / 2],
      bottom: [0, frame.bottom - b.bottom],
    }[edge];
    moves[layer.id] = { dx: Math.round(target[0]), dy: Math.round(target[1]) };
  });
  return moves;
}

/**
 * How far each layer moves to be spread out evenly along an axis: the first and
 * the last stay, the others are put so that the gaps between them are the same.
 * @param {object[]} picked three or more
 * @param {'horizontal'|'vertical'} axis
 * @returns {Object<string, {dx: number, dy: number}>}
 */
function distribution(picked, axis, measured) {
  const horizontal = axis === 'horizontal';
  const items = picked
    .map((layer) => ({ layer, b: boundsOf(layer, measured) }))
    .sort((p, q) => (horizontal ? p.b.left - q.b.left : p.b.top - q.b.top));
  const start = (item) => (horizontal ? item.b.left : item.b.top);
  const end = (item) => (horizontal ? item.b.right : item.b.bottom);
  const span = end(items[items.length - 1]) - start(items[0]);
  const filled = items.reduce((sum, item) => sum + end(item) - start(item), 0);
  const gap = (span - filled) / (items.length - 1);
  const moves = {};
  let cursor = start(items[0]);
  items.forEach((item) => {
    const shift = Math.round(cursor - start(item));
    moves[item.layer.id] = horizontal ? { dx: shift, dy: 0 } : { dx: 0, dy: shift };
    cursor += end(item) - start(item) + gap;
  });
  return moves;
}

/**
 * The layers after the image was turned a quarter: each goes where its middle
 * goes, and turns with it.
 * @param {object[]} layers
 * @param {{width: number, height: number}} size the image before the turn
 * @param {1|-1} direction 1 to the right
 */
function turned(layers, size, direction, measured) {
  const step = matrix.quarterTurn(matrix.IDENTITY, size, direction);
  return layers.map((layer) => {
    const box = boxOf(layer, measured);
    return centredAt(layer, box, matrix.apply(step, middleOf(box)), {
      rotation: modulo(layer.rotation + 90 * direction, 360),
    });
  });
}

// A mirror puts a layer on the other side but does not mirror its content: a
// text stays a text that can be read
function mirroredAngle(rotation, axis) {
  const angle = modulo(axis === 'x' ? 180 - rotation : -rotation, 360);
  return angle > 90 && angle < 270 ? (angle + 180) % 360 : angle;
}

function mirrored(layers, size, axis, measured) {
  const step = matrix.mirror(matrix.IDENTITY, size, axis);
  return layers.map((layer) => {
    const box = boxOf(layer, measured);
    return centredAt(layer, box, matrix.apply(step, middleOf(box)), {
      rotation: mirroredAngle(layer.rotation, axis),
    });
  });
}

/** The layers after the image was stretched, from its top-left corner. */
function scaled(layers, x, y, measured) {
  const glyph = Math.sqrt(x * y);
  return layers.map((layer) => {
    const box = boxOf(layer, measured);
    // a box turned by a quarter has its sides along those of the image, which
    // can be stretched apart; turned by any other angle it could only be
    // skewed, so both sides grow by the same share
    const quarter = layer.rotation % 90 === 0;
    const sideways = layer.rotation % 180 !== 0;
    const along = !quarter ? glyph : sideways ? y : x;
    const across = !quarter ? glyph : sideways ? x : y;
    const [cx, cy] = middleOf(box);
    if (layer.type === 'text') {
      // the box of a text that takes the room it needs grows with its font
      const sized = layer.width != null;
      const width = sized ? layer.width * along : box.width * glyph;
      // a box with a height keeps it in proportion; with none, the words' own
      const height = layer.height != null ? layer.height * across : null;
      const next = { width: sized ? width : null, height };
      return centredAt(
        layer,
        { width, height: height != null ? height : box.height * glyph },
        [cx * x, cy * y],
        {
          ...next,
          fontSize: layer.fontSize * glyph,
          shadow: shadow.scaled(layer.shadow, glyph),
        }
      );
    }
    const next = { width: box.width * along, height: box.height * across };
    // a radius is a size, and grows with the layer
    const rounded = layer.corners
      ? { corners: corners.scaled(layer.corners, glyph) }
      : {};
    return centredAt(layer, next, [cx * x, cy * y], {
      ...next,
      ...rounded,
      shadow: shadow.scaled(layer.shadow, glyph),
    });
  });
}

/**
 * An angle of a layer: between 0 and 360, to a tenth of a degree.
 * @param {number} degrees
 */
function normalizeRotation(degrees) {
  if (typeof degrees !== 'number' || !Number.isFinite(degrees)) {
    throw new RangeError('an angle is a number of degrees');
  }
  return (Math.round((((degrees % 360) + 360) % 360) * 10) / 10) % 360;
}

/**
 * The layers after the saved area was turned: each goes where its middle goes,
 * and is turned by the same angle.
 * @param {object[]} layers
 * @param {number[]} m where a point of the area goes (see matrix.js)
 * @param {number} angle by how many degrees the area was turned
 */
function carried(layers, m, angle, measured) {
  return layers.map((layer) => {
    const box = boxOf(layer, measured);
    const moved = centredAt(layer, box, matrix.apply(m, middleOf(box)), {
      rotation: normalizeRotation(layer.rotation + angle),
    });
    // floating point leaves 700 as 700.0000000000002: a thousandth of a pixel is enough
    return {
      ...moved,
      x: Math.round(moved.x * 1000) / 1000,
      y: Math.round(moved.y * 1000) / 1000,
    };
  });
}

/** The layers after the image was moved under the frame. */
function moved(layers, dx, dy) {
  return layers.map((layer) => ({ ...layer, x: layer.x + dx, y: layer.y + dy }));
}

module.exports = {
  LINE_HEIGHT,
  TEXT_DEFAULTS,
  boxOf,
  boundsOf,
  EDGES,
  alignment,
  distribution,
  newText,
  newImage,
  newShape,
  turned,
  mirrored,
  scaled,
  moved,
  carried,
  normalizeRotation,
};
