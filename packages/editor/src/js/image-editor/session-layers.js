'use strict';

// The layers part of a session (ADR 0033): adding, ordering, hiding and
// removing what is stacked above the base image, and the texts among them.
// Every change is one step of the history, and is no step at all when it
// changes nothing, so that a button pressed at the end of the stack is not
// something to undo.

const layers = require('./layers');
const { normalizeColor } = require('./color');

const ALIGNMENTS = ['left', 'center', 'right'];
const VERTICAL_ALIGNMENTS = ['top', 'middle', 'bottom'];
const MOVES = ['forward', 'backward', 'front', 'back'];
const {
  SHAPE_TYPES: SHAPES,
  MIN_STAR_POINTS,
  MAX_STAR_POINTS,
} = require('./shape-geometry');
// the style of a text, and how each part of it is made valid
const STYLE = {
  fontSize: (value) => {
    if (!Number.isFinite(value) || value < 1) {
      throw new RangeError('a font size is a number of px, at least 1');
    }
    return Math.min(Math.round(value), 2000);
  },
  color: (value) => {
    const color = normalizeColor(value);
    if (!color) throw new RangeError(`${value} is not a colour`);
    return color;
  },
  bold: Boolean,
  italic: Boolean,
  align: (value) => {
    if (!ALIGNMENTS.includes(value)) {
      throw new RangeError(`cannot align a text ${value}`);
    }
    return value;
  },
  verticalAlign: (value) => {
    if (!VERTICAL_ALIGNMENTS.includes(value)) {
      throw new RangeError(`cannot align a text ${value}, vertically`);
    }
    return value;
  },
  lineHeight: (value) => {
    if (!Number.isFinite(value)) {
      throw new RangeError('a line height is a number of font sizes');
    }
    return Math.round(Math.min(Math.max(value, 0.8), 3) * 100) / 100;
  },
  letterSpacing: (value) => {
    if (!Number.isFinite(value)) {
      throw new RangeError('a letter spacing is a number of px');
    }
    return Math.round(Math.min(Math.max(value, -10), 100) * 10) / 10;
  },
  underline: Boolean,
  fontFamily: (value) => {
    if (typeof value !== 'string' || !value.trim()) {
      throw new RangeError('a font family is a name');
    }
    return value.trim();
  },
};

// how far a copy is put from what it copies, in px
const DUPLICATE_OFFSET = 20;

const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);

/**
 * @param {object} session what the layers need of the session
 * @param {{measured: object, lastId: number}} session.transient what is not
 *   part of the image: what the canvas measured, and the ids given so far
 * @param {() => object} session.state the state of the image
 * @param {(next: (state: object) => object) => void} session.change one step
 */
function layerActions({ transient, state, change, settle }) {
  const find = (id) => {
    const found = state().layers.find((layer) => layer.id === id);
    if (!found) throw new RangeError(`there is no layer ${id}`);
    return found;
  };

  // Changes one layer, as one step, unless it comes out as it was
  function update(id, patch, options) {
    const before = find(id);
    if (same({ ...before, ...patch }, before)) {
      // a control let go where it already was: its gesture is over all the same
      if (!(options && options.merge)) settle();
      return;
    }
    change((next) => {
      next.layers = next.layers.map((layer) =>
        layer.id === id ? { ...layer, ...patch } : layer
      );
      return next;
    }, options);
  }

  // Layers moved, each by its own distance, as one step, unless none moves
  function applyMoves(moves) {
    if (!Object.values(moves).some(({ dx, dy }) => dx || dy)) return;
    change((next) => {
      next.layers = next.layers.map((layer) => {
        const move = moves[layer.id];
        return move
          ? { ...layer, x: layer.x + move.dx, y: layer.y + move.dy }
          : layer;
      });
      return next;
    });
  }

  function addShape(type, options) {
    const { width, height } = options;
    if (!(width >= 1) || !(height >= 1)) {
      throw new RangeError('a shape needs a size, in px');
    }
    const color = STYLE.color(options.color);
    transient.lastId += 1;
    const id = `layer-${transient.lastId}`;
    const shape = layers.newShape(id, type, { ...options, color });
    change((next) => {
      next.layers.push(shape);
      return next;
    });
    return id;
  }

  return {
    // The ids of the layers, from the back to the front
    layerOrder: () => state().layers.map((layer) => layer.id),
    layer: (id) => ({ ...find(id) }),
    // What the saved file shows, from the back to the front
    visibleLayers: () => state().layers.filter((layer) => layer.visible),

    /**
     * Puts a text in front of the layers there are.
     * @param {{text: string, x: number, y: number}} options and any style
     * @returns {string} the id of the layer
     */
    addText(options) {
      transient.lastId += 1;
      const id = `layer-${transient.lastId}`;
      const text = layers.newText(id, options);
      change((next) => {
        next.layers.push(text);
        return next;
      });
      return id;
    },

    /**
     * @param {string} id
     * @param {'forward'|'backward'|'front'|'back'} where one step, or all the way
     */
    moveLayer(id, where) {
      if (!MOVES.includes(where)) {
        throw new RangeError(`cannot move a layer ${where}`);
      }
      find(id);
      const order = state().layers.map((layer) => layer.id);
      const at = order.indexOf(id);
      const to = {
        forward: Math.min(at + 1, order.length - 1),
        backward: Math.max(at - 1, 0),
        front: order.length - 1,
        back: 0,
      }[where];
      if (to === at) return;
      change((next) => {
        const [moved] = next.layers.splice(at, 1);
        next.layers.splice(to, 0, moved);
        return next;
      });
    },

    /**
     * Puts a layer at a place of the stack, 0 being the back
     * @param {string} id
     * @param {number} index
     */
    moveLayerTo(id, index) {
      find(id);
      const order = state().layers.map((layer) => layer.id);
      const at = order.indexOf(id);
      const to = Math.min(Math.max(Math.round(index), 0), order.length - 1);
      if (to === at) return;
      change((next) => {
        const [moved] = next.layers.splice(at, 1);
        next.layers.splice(to, 0, moved);
        return next;
      });
    },

    /**
     * A copy of a layer, just in front of it and a little aside so that it can
     * be told from it, and free to be moved.
     * @param {string} id
     * @returns {string} the id of the copy
     */
    duplicateLayer(id) {
      const original = find(id);
      transient.lastId += 1;
      const copyId = `layer-${transient.lastId}`;
      const copy = {
        ...JSON.parse(JSON.stringify(original)),
        id: copyId,
        x: original.x + DUPLICATE_OFFSET,
        y: original.y + DUPLICATE_OFFSET,
        locked: false,
      };
      change((next) => {
        const at = next.layers.findIndex((layer) => layer.id === id);
        next.layers.splice(at + 1, 0, copy);
        return next;
      });
      return copyId;
    },

    // How much of a layer shows: 0 (nothing) to 1 (all of it)
    setLayerOpacity(id, opacity, { live = false } = {}) {
      const value = Number(opacity);
      if (!Number.isFinite(value)) {
        throw new RangeError('an opacity is a number, from 0 to 1');
      }
      update(
        id,
        { opacity: Math.min(Math.max(value, 0), 1) },
        { merge: live && `opacity:${id}` }
      );
    },

    // A layer that is locked cannot be moved, resized or turned
    setLocked(id, locked) {
      update(id, { locked: Boolean(locked) });
    },

    // The name its user gave a layer, which the panel shows in place of what it
    // is made of; empty gives it back
    setLayerName(id, name) {
      update(id, { name: String(name).trim().slice(0, 60) });
    },

    /**
     * Moves layers by the same distance, as one step: what the arrow keys do to
     * a selection of several. A locked layer stays.
     * @param {string[]} ids
     * @param {number} dx
     * @param {number} dy
     */
    moveLayersBy(ids, dx, dy, { live = false } = {}) {
      const moving = ids.filter((id) => !find(id).locked);
      if (!moving.length || (!dx && !dy)) return;
      change((next) => {
        next.layers = next.layers.map((layer) =>
          moving.includes(layer.id)
            ? { ...layer, x: layer.x + dx, y: layer.y + dy }
            : layer
        );
        return next;
      }, { merge: live && `move:${moving.join(',')}` });
    },

    /**
     * Lines layers up on one edge or on a centre: of the whole they make, or, a
     * layer alone, of the image. A locked layer stays where it is.
     * @param {string[]} ids
     * @param {'left'|'center'|'right'|'top'|'middle'|'bottom'} edge
     */
    alignLayers(ids, edge) {
      if (!layers.EDGES.includes(edge)) {
        throw new RangeError(`cannot align on ${edge}`);
      }
      const picked = ids.map(find).filter((layer) => !layer.locked);
      if (!picked.length) return;
      const within = ids.length === 1 ? state() : null;
      applyMoves(layers.alignment(picked, edge, within, transient.measured));
    },

    /**
     * Spreads three or more layers evenly along an axis.
     * @param {string[]} ids
     * @param {'horizontal'|'vertical'} axis
     */
    distributeLayers(ids, axis) {
      if (!['horizontal', 'vertical'].includes(axis)) {
        throw new RangeError(`cannot distribute ${axis}`);
      }
      const picked = ids.map(find).filter((layer) => !layer.locked);
      if (picked.length < 3) return;
      applyMoves(layers.distribution(picked, axis, transient.measured));
    },

    setVisible(id, visible) {
      update(id, { visible: Boolean(visible) });
    },

    removeLayer(id) {
      find(id);
      change((next) => {
        next.layers = next.layers.filter((layer) => layer.id !== id);
        return next;
      });
    },

    /**
     * Takes several layers away as one step, so that one undo gives them all back.
     * @param {string[]} ids
     */
    removeLayers(ids) {
      ids.forEach(find);
      if (!ids.length) return;
      change((next) => {
        next.layers = next.layers.filter((layer) => !ids.includes(layer.id));
        return next;
      });
    },

    /**
     * Puts a picture in front of the layers there are.
     * @param {{source: string, label?: string, x: number, y: number, width: number, height: number}} options
     * @returns {string} the id of the layer
     */
    addImage(options) {
      const { source, width, height } = options;
      if (typeof source !== 'string' || !source) {
        throw new RangeError('an image layer needs to say which picture it is');
      }
      if (!(width >= 1) || !(height >= 1)) {
        throw new RangeError('an image layer needs a size, in px');
      }
      transient.lastId += 1;
      const id = `layer-${transient.lastId}`;
      const image = layers.newImage(id, options);
      change((next) => {
        next.layers.push(image);
        return next;
      });
      return id;
    },

    /**
     * Puts a rectangle in front of the layers there are.
     * @param {{x: number, y: number, width: number, height: number, color: string}} options
     * @returns {string} the id of the layer
     */
    addRectangle: (options) => addShape('rectangle', options),

    /** The same, an ellipse in the box. */
    addEllipse: (options) => addShape('ellipse', options),

    /** The same, an arrow or a star in the box. */
    addArrow: (options) => addShape('arrow', options),
    addStar: (options) => addShape('star', options),

    // The colour of a shape, written #rrggbb
    setShapeColor(id, color) {
      if (!SHAPES.includes(find(id).type)) {
        throw new RangeError('only a shape has a colour of its own');
      }
      update(id, { color: STYLE.color(color) });
    },

    // How many points a star has
    setStarPoints(id, count) {
      if (find(id).type !== 'star') throw new RangeError('only a star has points');
      const number = Math.round(Number(count));
      if (!(number >= MIN_STAR_POINTS && number <= MAX_STAR_POINTS)) {
        throw new RangeError(
          `a star has from ${MIN_STAR_POINTS} to ${MAX_STAR_POINTS} points`
        );
      }
      update(id, { points: number });
    },

    // The words of a text
    setLayerText(id, text) {
      if (find(id).type !== 'text') throw new RangeError('only a text has words');
      update(id, { text: String(text) });
    },

    /**
     * @param {string} id
     * @param {{fontSize?: number, color?: string, bold?: boolean, italic?: boolean, align?: string, fontFamily?: string}} style
     */
    setTextStyle(id, style) {
      const patch = {};
      Object.keys(style).forEach((name) => {
        if (!STYLE[name]) throw new RangeError(`a text has no ${name}`);
        patch[name] = STYLE[name](style[name]);
      });
      update(id, patch);
    },

    /**
     * An outline round a text or a shape: a colour and a width in px, or none
     * (null, or a width of 0).
     * @param {string} id
     * @param {{color: string, width: number}|null} stroke
     */
    setLayerStroke(id, stroke) {
      if (find(id).type === 'image') {
        throw new RangeError('a picture has no outline');
      }
      if (!stroke || !(Number(stroke.width) > 0)) {
        update(id, { stroke: null });
        return;
      }
      update(id, {
        stroke: {
          color: STYLE.color(stroke.color),
          width: Math.min(Math.round(Number(stroke.width) * 10) / 10, 50),
        },
      });
    },

    // Turns a layer by any angle, about its middle: its place does not change
    setLayerRotation(id, degrees) {
      if (find(id).locked) return;
      update(id, { rotation: layers.normalizeRotation(degrees) });
    },

    // Moves or resizes a layer, by hand. Giving a text a width is what makes
    // it wrap in a box of that width, and a height gives the box its own room, in
    // which the text is aligned; none (null) gives back the room the words need.
    // A picture or a shape has both sides.
    setLayerBox(id, { x, y, width, height, rotation }, { live = false } = {}) {
      if (find(id).locked) return;
      const patch = {};
      if (rotation !== undefined) {
        patch.rotation = layers.normalizeRotation(rotation);
      }
      if (Number.isFinite(x)) patch.x = Math.round(x);
      if (Number.isFinite(y)) patch.y = Math.round(y);
      const isText = find(id).type === 'text';
      if (Number.isFinite(width)) {
        patch.width = Math.max(Math.round(width), 1);
        if (isText) patch.wrap = true;
      } else if (width === null && isText) {
        // back to the room the words need
        patch.width = null;
        patch.wrap = false;
      }
      // a text takes the room its words need unless it is given a height, in
      // which it is aligned; a picture or a shape has one of its own
      if (Number.isFinite(height)) {
        patch.height = Math.max(Math.round(height), 1);
      } else if (height === null && isText) {
        patch.height = null;
      }
      // a run of nudges by the arrow keys is one step
      update(id, patch, { merge: live && `box:${id}` });
    },

    // What the canvas measured of the texts it drew: not the image, so not a
    // step, only what is needed to follow a text when the image changes
    setMeasured(measured) {
      transient.measured = { ...measured };
    },
  };
}

module.exports = { layerActions };
