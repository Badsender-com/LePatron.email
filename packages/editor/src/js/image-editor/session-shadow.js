'use strict';

// The shadow part of a session (ADR 0033): a drop shadow on the base image or on
// any layer. One step of the history, and none when it changes nothing.

const shadow = require('./shadow');

/**
 * @param {object} session what the shadows need of the session
 * @param {() => object} session.state the state of the image
 * @param {(next: (state: object) => object) => void} session.change one step
 */
function shadowActions({ state, change }) {
  return {
    /**
     * Gives the base image or a layer a drop shadow, or takes it off with none.
     * The base image's shadow makes the saved area larger, by the room it takes.
     * @param {string} target 'base' or the id of a layer
     * @param {{color: string, offsetX: number, offsetY: number, blur: number}|null} value
     */
    setShadow(target, value) {
      const next = shadow.normalize(value);
      const layer =
        target === 'base'
          ? null
          : state().layers.find((item) => item.id === target);
      if (target !== 'base' && !layer) {
        throw new RangeError(`there is no layer ${target}`);
      }
      const current = layer ? layer.shadow : state().base.shadow;
      if (JSON.stringify(next) === JSON.stringify(current)) return;
      change((draft) => {
        if (layer) draft.layers.find((item) => item.id === target).shadow = next;
        else draft.base.shadow = next;
        return draft;
      });
    },
  };
}

module.exports = { shadowActions };
