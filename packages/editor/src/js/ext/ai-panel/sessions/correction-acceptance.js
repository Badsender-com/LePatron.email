'use strict';

const {
  placeCorrection,
} = require('../../../../../../shared/text-correction/place-correction');
const { optionsOf, sideOf } = require('./correction-sides');

// `undone`: the editor's undo took it back. `reverted`: the user undid it
// with « Annuler ». Both can be accepted again, one by one.
const isOpen = (c) =>
  c.status === 'pending' || c.status === 'undone' || c.status === 'reverted';
// What accepting them all takes: neither a rewrite nor a correction the user
// undid on purpose.
const isBulk = (c) => c.rewrite !== true && c.status !== 'reverted';
const reverseOf = (c) => ({ before: c.after, after: c.before });

/**
 * Accepting and ignoring the corrections of a session (ADR 0011). An accepted
 * correction is placed again in the field as it stands, and written as one
 * step of the editor's undo; one the text no longer holds is `stale`. The
 * field's HTML before and after each write is kept: the undo and the redo
 * bring those values back, which tells the correction's side for sure.
 *
 * « Annuler » writes the inverse correction, the text after back to the text
 * before, the same way: a new step of the editor's undo, so that undoing it
 * applies the correction again and the history keeps its order, whichever
 * correction was undone. A correction the text no longer holds is left as it
 * is, and `undoRefused` says so.
 *
 * @param {{ editor: Object, state: Object }} params
 */
function createAcceptance({ editor, state }) {
  // By correction id: { before, after }, the field's HTML around the write.
  const written = new Map();
  // The corrections the user undid with « Annuler »: the undo and the redo
  // bring them back to `accepted` and `reverted`, not to `undone`.
  const reverted = new Set();

  const sideNow = (correction) =>
    sideOf(
      editor.readField(correction.blockId, correction.field),
      correction,
      written.get(correction.id)
    );

  // Write one correction in its field as it stands now: its status says how
  // it went. Two corrections of one field: the next one reads this result.
  // The editor never throws on a write: it only leaves the field as it was.
  function write(correction) {
    const current = editor.readField(correction.blockId, correction.field);
    const side = sideOf(current, correction, written.get(correction.id));
    if (side !== 'before') {
      correction.status = side === 'after' ? 'accepted' : 'stale';
      return;
    }
    const { html } = placeCorrection(
      current,
      correction,
      optionsOf(correction.role)
    );
    editor.writeField(correction.blockId, correction.field, html);
    // Written as placed, or the field changed under it.
    if (editor.readField(correction.blockId, correction.field) === html) {
      written.set(correction.id, { before: current, after: html });
      reverted.delete(correction.id);
      correction.status = 'accepted';
    } else {
      correction.status = 'stale';
    }
  }

  // Accept corrections as one step of the editor's undo.
  function acceptMany(corrections) {
    const open = corrections.filter(isOpen);
    if (open.length) {
      editor.startMultiple();
      try {
        open.forEach(write);
      } finally {
        editor.stopMultiple();
      }
    }
    const accepted = open.filter((c) => c.status === 'accepted').length;
    return { accepted, stale: open.length - accepted };
  }

  // The field with the correction taken out, or null. Just as written, the
  // field goes back to its value before: placing the inverse may find the
  // text after twice (« sa → ça » in « ça marche. Et sa ? »).
  function withoutCorrection(correction, current) {
    const record = written.get(correction.id);
    if (record && current === record.after) return record.before;
    if (sideOf(current, correction, record) !== 'after') return null;
    const placed = placeCorrection(
      current,
      reverseOf(correction),
      optionsOf(correction.role)
    );
    return placed.refused ? null : placed.html;
  }

  // Undo an accepted correction as one step of the editor's undo.
  function revert(correction) {
    const { blockId, field } = correction;
    const current = editor.readField(blockId, field);
    const html = withoutCorrection(correction, current);
    if (html !== null) {
      editor.startMultiple();
      try {
        editor.writeField(blockId, field, html);
      } finally {
        editor.stopMultiple();
      }
    }
    // Written as placed, or the field changed under it.
    const done = html !== null && editor.readField(blockId, field) === html;
    correction.undoRefused = !done;
    if (!done) return false;
    // The editor's undo brings `after` back, and the redo `before`: the
    // inverse write tells the side as the acceptance's did.
    written.set(correction.id, { before: html, after: current });
    reverted.add(correction.id);
    correction.status = 'reverted';
    return true;
  }

  const find = (id) => state.corrections.find((c) => c.id === id);

  return {
    // The corrections are analysed again: what was written of them no longer
    // tells anything.
    forget: () => {
      written.clear();
      reverted.clear();
    },
    methods: {
      // Each returns how many corrections it wrote, and how many it could not.
      accept(id) {
        const correction = find(id);
        return acceptMany(correction ? [correction] : []);
      },
      // A correction that rewrites more than it corrects is accepted on its
      // own, never with the others.
      acceptAll() {
        return acceptMany(state.corrections.filter(isBulk));
      },
      acceptBlock(blockId) {
        return acceptMany(
          state.corrections.filter(
            (c) => c.blockId === blockId && isBulk(c)
          )
        );
      },
      // « Annuler » on an accepted correction: whether it was undone.
      revert(id) {
        const correction = find(id);
        if (!correction || correction.status !== 'accepted') {
          return { reverted: false };
        }
        return { reverted: revert(correction) };
      },
      // After the editor's undo or redo: an accepted correction the text no
      // longer holds is undone, or reverted if « Annuler » undid it; one it
      // holds again is accepted.
      refresh() {
        state.corrections.forEach((correction) => {
          if (!['accepted', 'undone', 'reverted'].includes(correction.status)) {
            return;
          }
          const side = sideNow(correction);
          if (side === 'before') {
            correction.status = reverted.has(correction.id)
              ? 'reverted'
              : 'undone';
          }
          if (side === 'after') correction.status = 'accepted';
          // The text tells the side again: what « Annuler » could not do is
          // no longer true.
          if (side) correction.undoRefused = false;
        });
      },
      ignore(id) {
        const correction = find(id);
        // Undone ones too: still to answer, either way.
        if (
          correction &&
          ['pending', 'undone', 'reverted'].includes(correction.status)
        ) {
          correction.status = 'ignored';
        }
      },
    },
  };
}

module.exports = { createAcceptance };
