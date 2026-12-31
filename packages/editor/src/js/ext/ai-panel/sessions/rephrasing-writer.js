'use strict';

const {
  toMarkedText,
  toHtml,
} = require('../../../../../../shared/text-rephrasing/marked-text');

/**
 * Writing a version into the email, and taking it back (ADR 0043).
 *
 * A version is written from the text that was sent: once that text changed,
 * nothing is written. Each writing is one step of the editor's undo, the copy of
 * a duplicated block included. « Annuler »
 * is a new step too, and is refused once the text written was edited: it would
 * silently lose that edit.
 *
 * @param {{ editor: Object, blockId: string }} params
 */
function createWriter({ editor, blockId }) {
  // The last writing. In the block: { before, after }, the HTML of each field by
  // its path. In its copy: { copyId, content }.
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
    /**
     * The version in a copy of the block; a text not written keeps, there, that
     * of the original.
     * @returns {boolean} whether it was written
     */
    duplicate(fields, sources) {
      const changes = written(fields, sources);
      if (!changes) return false;
      let copyId = null;
      asOneStep(() => {
        copyId = editor.duplicateBlock(blockId);
        changes.forEach(({ path, html }) =>
          editor.writeField(copyId, path, html)
        );
      });
      last = { copyId, content: editor.blockContent(copyId) };
      return true;
    },
    /** @returns {boolean} whether it was taken back */
    revert() {
      if (last && last.copyId) {
        const { copyId, content } = last;
        // Anything done on the copy since, an image or a link too, is kept.
        if (!editor.hasBlock(copyId)) return false;
        if (editor.blockContent(copyId) !== content) return false;
        asOneStep(() => editor.removeBlock(copyId));
        return true;
      }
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
      if (last.copyId) return editor.hasBlock(last.copyId);
      if (holds(last.after)) return true;
      return holds(last.before) ? false : null;
    },
    forget() {
      last = null;
    },
  };
}

module.exports = { createWriter };
