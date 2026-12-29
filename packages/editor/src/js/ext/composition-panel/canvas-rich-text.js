'use strict';

const ko = require('knockout');
const {
  sanitizeRichText,
  sanitizeInlineText,
} = require('../../../../../shared/block-builder/rich-text.js');
const {
  isBlankRichText,
} = require('../../../../../shared/block-builder/generate.js');
const {
  VALID_ELEMENTS,
  VALID_STYLES,
  VALID_INLINE_ELEMENTS,
  VALID_INLINE_STYLES,
  ignoreEnter,
} = require('../../vue/components/block-builder-modal/rich-text-field.js');

// A composed text, or a button's label, edited in the email with the text
// editor of every other block: the same toolbar, less what each does not keep.
//
// Not the `wysiwyg` binding: what is stored is not what the editor holds, but
// what the generator's sanitiser keeps of it (rich-text.js).

// Markup typed by hand, and the AI actions, which work on a template's fields:
// the block's own toolbar offers those of a composed block.
const LEFT_OUT = ['code', 'aiactions'];
// And in a label: a link, as it is in one, and a size, which Outlook would cut
// (shared/block-builder/rich-text-styles.js).
const LEFT_OUT_INLINE = LEFT_OUT.concat([
  'linkcolor',
  'linkcolorbutton',
  'unlinkcolorbutton',
  'fontsizedialog',
  'fontsizedialogbutton',
]);

// A block is often rendered twice in a row — opened, then resized: its editors
// wait for the last one.
const START_DELAY_MS = 150;

const words = (value) =>
  (Array.isArray(value) ? value.join(' ') : value || '').split(/\s+/);

function toolbarWithout(toolbar, leftOut) {
  return (toolbar || '')
    .split('|')
    .map((group) =>
      words(group)
        .filter((name) => name && !leftOut.includes(name))
        .join(' ')
    )
    .filter(Boolean)
    .join(' | ');
}

function formatsWithout(formats) {
  return (formats || [])
    .filter((format) => !LEFT_OUT.includes(format.inline))
    .map((format) =>
      format.items ? { ...format, items: formatsWithout(format.items) } : format
    );
}

/**
 * The options of the editor's texts, held to what a composed text keeps.
 *
 * @param {Object} full
 * @param {boolean} [inline] for one line of words: a button's label
 */
function composedTextOptions(full, inline = false) {
  const leftOut = inline ? LEFT_OUT_INLINE : LEFT_OUT;
  const options = {
    ...full,
    toolbar1: toolbarWithout(full.toolbar1, leftOut),
    toolbar2: toolbarWithout(full.toolbar2, leftOut),
    plugins: [
      words(full.plugins)
        .filter((name) => !leftOut.includes(name))
        .join(' '),
    ],
    inline: true,
    hidden_input: false,
    menubar: false,
    skin: 'gray-flat',
    schema: 'html5',
    preview_styles: false,
    paste_as_text: true,
    forced_root_block: inline ? '' : 'p',
    valid_elements: inline ? VALID_INLINE_ELEMENTS : VALID_ELEMENTS,
    valid_styles: inline ? VALID_INLINE_STYLES : VALID_STYLES,
    extended_valid_elements: '',
    entity_encoding: 'raw',
  };
  if (inline) {
    options.paste_preprocess = (plugin, pasted) => {
      pasted.content = sanitizeInlineText(pasted.content);
    };
  }
  if (full.style_formats) {
    options.style_formats = formatsWithout(full.style_formats);
  }
  return options;
}

// One paragraph alone is a text without paragraphs: the editor wraps it as
// soon as it is clicked, which is no change.
const LONE_PARAGRAPH = /^<p[^>]*>([\s\S]*)<\/p>$/;

/**
 * What is stored of what the editor holds. Given back what it returned, it
 * changes nothing: a space just typed at the end stays, or the text would be
 * put back under the cursor without it.
 */
function toStored(content, inline = false) {
  const sanitize = inline ? sanitizeInlineText : sanitizeRichText;
  const clean = sanitize(String(content).replace(/\ufeff/g, ''));
  if (isBlankRichText(clean)) return '';
  if (inline) return clean;
  const lone = LONE_PARAGRAPH.exec(clean);
  return lone && !/<p[\s>]/.test(lone[1]) ? lone[1] : clean;
}

/** Puts the caret where the click was, or at the end of the text. */
function placeCaret(editor, element, point) {
  const range =
    point && document.caretRangeFromPoint
      ? document.caretRangeFromPoint(point.x, point.y)
      : null;
  if (range && element.contains(range.startContainer)) {
    editor.selection.setRng(range);
    return;
  }
  editor.selection.select(element, true);
  editor.selection.collapse(false);
}

/**
 * @param {Object} options
 * @param {HTMLElement} options.node the slot, empty
 * @param {string} options.value
 * @param {string} options.placeholder shown while it is blank
 * @param {Function} options.write called with what is to be stored
 * @param {Function} options.leave called when the text loses the focus
 * @param {boolean} [options.inline] one line of words: a button's label
 * @returns {{set: Function, focus: Function, dispose: Function}}
 */
function canvasRichText({
  node,
  value,
  placeholder,
  write,
  leave,
  inline = false,
}) {
  let editor = null;
  let focusAt = null;
  let last = toStored(value, inline);

  const showBlank = () =>
    node.classList.toggle(
      'lp-canvas-slot--blank',
      isBlankRichText(node.innerHTML)
    );
  node.classList.add('lp-canvas-slot');
  node.classList.toggle('lp-canvas-slot--inline', inline);
  node.setAttribute('data-placeholder', placeholder);
  node.innerHTML = last;
  showBlank();

  const read = () => {
    showBlank();
    const next = toStored(editor.getContent(), inline);
    if (next === last) return;
    last = next;
    write(next);
  };
  const focus = (point) => {
    if (!editor) {
      focusAt = { point };
      return;
    }
    if (node.contains(document.activeElement)) return;
    editor.focus();
    placeCaret(editor, node, point);
    editor.nodeChanged();
  };

  const start = () => {
    if (!window.tinymce) return;
    window.tinymce.init({
      ...composedTextOptions(ko.bindingHandlers.wysiwyg.fullOptions, inline),
      target: node,
      setup(created) {
        created.on('init', () => {
          editor = created;
          if (focusAt) focus(focusAt.point);
        });
        created.on('input keyup change undo redo', () => {
          if (editor) read();
        });
        // A template's text does the same: the click selects its block.
        created.on('focus', () => {
          created.nodeChanged();
          node.click();
        });
        created.on('blur', () => {
          window.getSelection().removeAllRanges();
          leave();
        });
        // Return starts a paragraph, with or without the shift key, as in a
        // template's text (bindings/wysiwygs.js).
        created.on('keydown', (event) => {
          if (inline) ignoreEnter(event);
          else if (event.keyCode === 13) event.shiftKey = false;
        });
      },
    });
  };
  const timer = setTimeout(start, START_DELAY_MS);

  return {
    focus,
    /** Changed elsewhere: an undo, the panel. What was typed here is not. */
    set(next) {
      const stored = toStored(next, inline);
      if (next === last || stored === last) return;
      last = stored;
      if (editor) editor.setContent(stored);
      else node.innerHTML = stored;
      showBlank();
    },
    dispose() {
      clearTimeout(timer);
      const started =
        editor ||
        (window.tinymce && node.id ? window.tinymce.get(node.id) : null);
      if (started) started.remove();
      editor = null;
    },
  };
}

/**
 * A button's label. Edited in a node of its own: the slot is the link, which a
 * text editor does not take as its root.
 */
function canvasInlineText(options) {
  const label = document.createElement('span');
  options.node.appendChild(label);
  return canvasRichText({ ...options, node: label, inline: true });
}

module.exports = {
  canvasRichText,
  canvasInlineText,
  composedTextOptions,
  toStored,
};
