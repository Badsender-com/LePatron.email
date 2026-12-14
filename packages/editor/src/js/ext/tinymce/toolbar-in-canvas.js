'use strict';

/**
 * The text editor's toolbar floats next to the field being edited, and is wider
 * than a narrow canvas (its AI button comes first for that reason, ADR 0011).
 * TinyMCE places it against the field, inside the window only: beside a field
 * at the left of the email it went under the left bar, beside one at the right
 * under the open panel or the panel rail, and above a field scrolled to the top
 * under the top bar. It is kept in the visible canvas: below the top bar,
 * between the left bar and the room the canvas makes for the open panel (ADR
 * 0020). Wider than that room, its start stays visible.
 */

// The scrolling area the email is edited in. The open panel floats over it,
// and it makes room for that panel by a padding on its right.
const CANVAS_ID = 'main-wysiwyg-area';
const RAIL_SELECTOR = '.panel-rail';

/**
 * Where the toolbar may be, in the window's coordinates: the canvas's box, less
 * its scrollbar and the room it makes for the open panel, and never under the
 * panel rail that floats over it. Read from the layout, so it follows the top
 * bar's height, the left bar's width and the panel's room.
 * @param {Document} [doc]
 * @returns {{ top: number, left: number, right: number } | null}
 */
function canvasBounds(doc = document) {
  const canvas = doc.getElementById(CANVAS_ID);
  if (!canvas) return null;
  const box = canvas.getBoundingClientRect();
  const style = doc.defaultView.getComputedStyle(canvas);
  const roomForPanel = parseFloat(style.paddingRight) || 0;
  // clientWidth leaves the vertical scrollbar out; a canvas laid out by no
  // engine (no clientWidth) is taken whole.
  const width = canvas.clientWidth || box.right - box.left;
  let right = box.left + width - roomForPanel;
  const rail = doc.querySelector(RAIL_SELECTOR);
  if (rail) {
    const railBox = rail.getBoundingClientRect();
    if (railBox.right > railBox.left) right = Math.min(right, railBox.left);
  }
  return { top: box.top, left: box.left, right };
}

/**
 * How far to move a toolbar to keep it in the bounds: down below their top,
 * left to end at their right edge, never past their left edge, which wins
 * when the toolbar is wider than the bounds.
 * @param {{ top: number, left: number, right: number }} toolbar
 * @param {{ top: number, left: number, right: number }} bounds
 * @returns {{ x: number, y: number }}
 */
function toolbarShift(toolbar, bounds) {
  let x = 0;
  if (toolbar.right > bounds.right) x = bounds.right - toolbar.right;
  if (toolbar.left + x < bounds.left) x = bounds.left - toolbar.left;
  const y = toolbar.top < bounds.top ? bounds.top - toolbar.top : 0;
  return { x, y };
}

/**
 * @param {Object} editor a TinyMCE 4 editor, inline
 * @param {Document} [doc]
 * @returns {{ x: number, y: number }} how far the toolbar was moved, in pixels
 */
function keepToolbarInCanvas(editor, doc = document) {
  const none = { x: 0, y: 0 };
  const panel = editor && editor.theme && editor.theme.panel;
  if (!panel || typeof panel.getEl !== 'function') return none;
  const visible = panel.state ? panel.state.get('visible') : panel._visible;
  const element = panel.getEl();
  if (!visible || !element) return none;
  const bounds = canvasBounds(doc);
  if (!bounds) return none;

  const shift = toolbarShift(element.getBoundingClientRect(), bounds);
  if (shift.x !== 0 || shift.y !== 0) panel.moveBy(shift.x, shift.y);
  return shift;
}

// Installed once per TinyMCE, however many times the editor starts (a
// template swapped).
const installed = new WeakSet();

/**
 * Keep every inline editor's toolbar in the canvas: after TinyMCE places it,
 * on focus and on each change of the selection.
 * @param {Object} tinymce
 */
function installToolbarInCanvas(tinymce) {
  if (installed.has(tinymce)) return;
  installed.add(tinymce);
  tinymce.on('AddEditor', ({ editor }) => {
    // After the theme's own placement, which listens to the same events.
    const keep = () => setTimeout(() => keepToolbarInCanvas(editor), 0);
    editor.on('focus nodechange', keep);
  });
}

module.exports = {
  canvasBounds,
  toolbarShift,
  keepToolbarInCanvas,
  installToolbarInCanvas,
};
