'use strict';

// Editing a text where it is, on the canvas (ADR 0033): a double click puts a
// field of several lines over the text, drawn as the text is (its font, its
// size, its colour, its alignment, turned as it is), and the text itself waits
// behind it. Enter makes a new line; a click elsewhere, or Ctrl+Enter, applies
// the words; Escape leaves them as they were. DOM over a canvas, so checked in
// the running app: the session and the editor do not know about it, they are
// told the words that came out.

const { LINE_HEIGHT } = require('./layers');

const ACCENT = '#00acdc';

// What of a text its field has to be told, to look like it
function styleOf(area, layer, node) {
  const scale = node.getAbsoluteScale().x;
  const position = node.getAbsolutePosition();
  const wrapped = layer.width != null;
  Object.assign(area.style, {
    position: 'absolute',
    left: `${position.x}px`,
    top: `${position.y}px`,
    width: `${node.width() * scale}px`,
    height: `${node.height() * scale}px`,
    margin: '0',
    padding: '0',
    border: '0',
    outline: `2px solid ${ACCENT}`,
    outlineOffset: '2px',
    background: 'transparent',
    resize: 'none',
    overflow: 'hidden',
    whiteSpace: wrapped ? 'pre-wrap' : 'pre',
    wordWrap: 'break-word',
    transformOrigin: '0 0',
    transform: `rotate(${node.getAbsoluteRotation()}deg)`,
    fontFamily: layer.fontFamily,
    fontSize: `${layer.fontSize * scale}px`,
    fontWeight: layer.bold ? 'bold' : 'normal',
    fontStyle: layer.italic ? 'italic' : 'normal',
    lineHeight: String(layer.lineHeight || LINE_HEIGHT),
    letterSpacing: `${(layer.letterSpacing || 0) * scale}px`,
    textDecoration: layer.underline ? 'underline' : 'none',
    textAlign: layer.align,
    color: layer.color,
    zIndex: '5',
  });
}

/**
 * @param {Konva.Stage} stage
 * @param {Konva.Layer} layer the layer the texts are drawn in
 */
function createTextEditor(stage, layer) {
  let open = null;

  function close() {
    if (!open) return;
    const { area, node, onBlur } = open;
    open = null;
    area.removeEventListener('blur', onBlur);
    if (area.parentNode) area.parentNode.removeChild(area);
    node.visible(true);
    layer.batchDraw();
  }

  return {
    // Whether a field is over a text, and which
    editing: () => (open ? open.id : null),

    /**
     * @param {Konva.Text} node the text as it is drawn
     * @param {object} text the layer of the session
     * @param {{onCommit: (words: string) => void}} callbacks
     */
    open(node, text, { onCommit }) {
      close();
      const area = document.createElement('textarea');
      area.value = text.text;
      area.setAttribute('data-editor-canvas-text', '');
      area.setAttribute('aria-label', text.text);
      styleOf(area, text, node);
      node.visible(false);
      layer.batchDraw();

      // the field is its own: the stage must not take a press in it for a drag
      ['mousedown', 'touchstart', 'wheel', 'click', 'dblclick'].forEach((name) =>
        area.addEventListener(name, (event) => event.stopPropagation())
      );

      const finish = (words) => {
        if (!open) return;
        close();
        if (words !== null && words !== text.text) onCommit(words);
      };
      const onBlur = () => finish(area.value);
      area.addEventListener('blur', onBlur);
      area.addEventListener('keydown', (event) => {
        event.stopPropagation();
        if (event.key === 'Escape') {
          // the editor must not take this for leaving
          event.preventDefault();
          finish(null);
        } else if (event.key === 'Enter' && (event.ctrlKey || event.metaKey)) {
          event.preventDefault();
          finish(area.value);
        }
      });
      // a text that takes the room its words need grows with them
      area.addEventListener('input', () => {
        if (text.height == null) {
          area.style.height = 'auto';
          area.style.height = `${area.scrollHeight}px`;
        }
        if (text.width == null) {
          area.style.width = `${area.scrollWidth + 2}px`;
        }
      });

      stage.content.appendChild(area);
      open = { id: text.id, area, node, onBlur };
      area.focus();
      area.select();
    },

    close,

    // A new drawing of the layer: the text is the new node, still hidden
    follow(nodes) {
      if (open && nodes[open.id]) {
        open.node = nodes[open.id];
        open.node.visible(false);
      }
    },
  };
}

module.exports = { createTextEditor };
