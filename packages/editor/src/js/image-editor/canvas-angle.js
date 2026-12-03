'use strict';

// The angle shown while something is being turned on the canvas (ADR 0033): a
// small label over the middle of what turns, at the size of the screen
// whatever the zoom. Konva again, so checked in the running app.

const Konva = require('konva');

/**
 * @param {Konva.Layer} overlay where the label is drawn, above the image
 * @returns {{
 *   show: (node: Konva.Node, degrees: number) => void,
 *   hide: () => void,
 *   destroy: () => void,
 * }}
 */
function createAngleLabel(overlay) {
  const label = new Konva.Label({ listening: false, visible: false });
  label.add(new Konva.Tag({ fill: '#111', cornerRadius: 4, opacity: 0.85 }));
  const text = new Konva.Text({
    fill: '#fff',
    fontSize: 13,
    fontFamily: 'Inter, sans-serif',
    padding: 5,
  });
  label.add(text);
  overlay.add(label);

  return {
    // over the middle of `node`, which is the point it turns about
    show(node, degrees) {
      const tenths = Math.round((((degrees % 360) + 360) % 360) * 10) / 10;
      text.text(`${tenths}°`);
      const zoom = overlay.getStage().scaleX();
      label.setAttrs({
        visible: true,
        x: node.x(),
        y: node.y(),
        scaleX: 1 / zoom,
        scaleY: 1 / zoom,
        offsetX: label.width() / 2,
        offsetY: label.height() / 2,
      });
    },
    hide() {
      label.visible(false);
    },
    destroy() {
      label.destroy();
    },
  };
}

module.exports = { createAngleLabel };
