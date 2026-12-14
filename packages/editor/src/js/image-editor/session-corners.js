'use strict';

// The corners part of a session (ADR 0033): rounding the base image, an added
// image or a rectangle. Every change is one step of the history, and no step
// when it changes nothing.

const corners = require('./corners');

// the kinds of layer that can have rounded corners; a text and an ellipse have
// none to give
const WITH_CORNERS = ['image', 'rectangle'];

/**
 * @param {object} session what the corners need of the session
 * @param {() => object} session.state the state of the image
 * @param {(next: (state: object) => object) => void} session.change one step
 */
function cornerActions({ state, change }) {
  const layerOf = (id) => state().layers.find((layer) => layer.id === id);

  return {
    /**
     * What has corners to round: the base image, and the layers that can.
     * @param {'corners'} what
     * @param {string} target 'base' or the id of a layer
     */
    can(what, target) {
      if (what !== 'corners') return false;
      if (target === 'base') return true;
      const layer = layerOf(target);
      return Boolean(layer) && WITH_CORNERS.includes(layer.type);
    },

    /**
     * Rounds the corners of the base image or of a layer: one radius in px for
     * the four, or an object with the corners to change. Capped at half the
     * shortest side of what is rounded.
     * @param {string} target 'base' or the id of a layer
     * @param {number|Object<string, number>} value
     */
    setCorners(target, value) {
      if (!this.can('corners', target)) {
        throw new RangeError(`${target} has no corners to round`);
      }
      const layer = target === 'base' ? null : layerOf(target);
      const box = layer || state();
      const current = layer ? layer.corners : state().base.corners;
      const next = corners.resolve(
        value,
        current,
        corners.maxRadius(box.width, box.height)
      );
      if (JSON.stringify(next) === JSON.stringify(current)) return;
      change((draft) => {
        if (target === 'base') draft.base.corners = next;
        else draft.layers.find((item) => item.id === target).corners = next;
        return draft;
      });
    },
  };
}

module.exports = { cornerActions };
