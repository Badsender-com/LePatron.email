'use strict';

// A button's label, typed on the button. Words and nothing else: no toolbar,
// no line, and a paste brings its text only.

const oneLine = (text) => String(text).replace(/\s*[\r\n]+\s*/g, ' ');

function caretFromPoint(node, point) {
  const selection = window.getSelection();
  let range =
    point && document.caretRangeFromPoint
      ? document.caretRangeFromPoint(point.x, point.y)
      : null;
  if (!range || !node.contains(range.startContainer)) {
    range = document.createRange();
    range.selectNodeContents(node);
    range.collapse(false);
  }
  selection.removeAllRanges();
  selection.addRange(range);
}

/** As canvasRichText (canvas-rich-text.js). */
function canvasPlainText({ node, value, placeholder, write, leave }) {
  let last = value;

  node.classList.add('lp-canvas-slot', 'lp-canvas-slot--plain');
  node.setAttribute('data-placeholder', placeholder);
  node.setAttribute('contenteditable', 'true');
  const show = (text) => {
    node.textContent = text;
    node.classList.toggle('lp-canvas-slot--blank', text.trim() === '');
  };
  show(value);

  const read = () => {
    const text = oneLine(node.textContent);
    node.classList.toggle('lp-canvas-slot--blank', text.trim() === '');
    if (text === last) return;
    last = text;
    write(text);
  };

  const listeners = {
    input: read,
    blur: leave,
    keydown(event) {
      if (event.key === 'Enter') event.preventDefault();
    },
    // Bold, italic: the browser's shortcuts would write tags.
    beforeinput(event) {
      if (/^(format|insertParagraph|insertLineBreak)/.test(event.inputType)) {
        event.preventDefault();
      }
    },
    paste(event) {
      event.preventDefault();
      const text = event.clipboardData.getData('text/plain');
      document.execCommand('insertText', false, oneLine(text));
    },
    drop: (event) => event.preventDefault(),
  };
  Object.keys(listeners).forEach((type) =>
    node.addEventListener(type, listeners[type])
  );

  return {
    focus(point) {
      if (document.activeElement === node) return;
      node.focus();
      caretFromPoint(node, point);
    },
    set(next) {
      if (next === last) return;
      last = next;
      show(next);
    },
    dispose() {},
  };
}

module.exports = { canvasPlainText };
