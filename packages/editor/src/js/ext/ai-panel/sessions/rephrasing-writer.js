'use strict';

const {
  toMarkedText,
  toHtml,
} = require('../../../../../../shared/text-rephrasing/marked-text');

/**
 * Writing a version into the email, and taking it back (ADR 0043).
 *
 * A version is written from the text that was sent: once that text changed,
 * nothing is written. Each writing is one step of the editor's undo. « Annuler »
 * is a new step too, and is refused once the text written was edited: it would
 * silently lose that edit.
 *
 * @param {{ editor: Object, blockId: string }} params
 */
function createWriter({ editor, blockId }) {
  // The last writing: { before, after }, the HTML of each field by its path.
  let last = null;

  function asOneStep(write) {
    editor.startMultiple();
    try {
      write();
    } finally {
      editor.stopMultiple();
    }
  }

  // The HTML of each field with its new text; null when one changed since.
  function written(fields, sources) {
    const changes = fields.map(({ path, text }) => {
      const current = editor.readField(blockId, path);
      const isSame =
        current !== undefined &&
        toMarkedText(current).text === sources[path].text;
      return isSame ? { path, current, html: toHtml(text, current) } : null;
    });
    return changes.includes(null) ? null : changes;
  }

  const holds = (values) =>
    Object.entries(values).every(
      ([path, html]) => editor.readField(blockId, path) === html
    );

  return {
    /** @returns {boolean} whether it was written */
    replace(fields, sources) {
      const changes = written(fields, sources);
      if (!changes) return false;
      asOneStep(() =>
        changes.forEach(({ path, html }) =>
          editor.writeField(blockId, path, html)
        )
      );
      last = { before: {}, after: {} };
      changes.forEach(({ path, current }) => {
        last.before[path] = current;
        last.after[path] = editor.readField(blockId, path);
      });
      return true;
    },
    /** @returns {boolean} whether it was taken back */
    revert() {
      if (!last || !holds(last.after)) return false;
      asOneStep(() =>
        Object.entries(last.before).forEach(([path, html]) =>
          editor.writeField(blockId, path, html)
        )
      );
      return true;
    },
    /**
     * Where the email stands after the editor's undo or redo: the writing
     * there (true), taken back (false), or neither (null).
     */
    isThere() {
      if (!last) return null;
      if (holds(last.after)) return true;
      return holds(last.before) ? false : null;
    },
    forget() {
      last = null;
    },
  };
}

module.exports = { createWriter };
