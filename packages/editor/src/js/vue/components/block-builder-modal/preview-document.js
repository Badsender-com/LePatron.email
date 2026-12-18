'use strict';

const {
  COLUMN_CHROME_CLASS,
  ELEMENT_ATTRIBUTE,
  STARTER_ATTRIBUTE,
  TYPE_ATTRIBUTE,
} = require('../../../../../../shared/block-builder/generate.js');

// The preview document of the block builder modal, and the names it is built
// on: the class names, ids and events that preview-surface.js and
// drag-surface.js share. Apart from the mixin so that file stays about
// behaviour; nothing here runs, it is the document the iframe is written with.

// Marks the selected row inside the preview. Prefixed, because it lands in a
// document that also holds the user's own markup.
const SELECTED_CLASS = 'lp-bb-selected';

// Set on the body while something is being dragged.
const DRAGGING_CLASS = 'lp-bb-dragging';

// The element being moved by a drag, dimmed so the cursor is not carrying an
// invisible thing.
const MOVING_CLASS = 'lp-bb-moving';

// The column a drop would land in, while something is dragged over it.
const COLUMN_TARGET_CLASS = `${COLUMN_CHROME_CLASS}--target`;

// The column chosen with the selected row: where the palette adds
// (selection.js). Marked the way a selected element is, so the user sees where
// a click on the palette will land before clicking.
const ACTIVE_COLUMN_CLASS = `${COLUMN_CHROME_CLASS}--active`;

// The insertion line: one element over the whole preview, placed at the edge
// the drop would land on (drag-surface.js), in pixels.
const DROP_LINE_ID = 'lp-bb-drop-line';
// The sheet holding what the composition derives, kept apart from the chrome
// one so a render can replace it without touching the rest.
const DERIVED_STYLE_ID = 'lp-bb-derived';
const DROP_LINE_HEIGHT = 4;

// The drop target of a block that holds nothing yet.
const EMPTY_DROP_ID = 'lp-bb-empty-drop';

// Set on the preview document once it has been written and wired up.
const PREVIEW_READY_FLAG = '__lpBlockBuilderPreview';

// Emitted on the component, with the document, each time a preview document is
// written — so another surface can listen on it without this one knowing what
// it listens for. A component event rather than a method to override: any
// number of mixins can subscribe, and their order does not matter.
const PREVIEW_READY_EVENT = 'preview-document-ready';

// Emitted the same way after every render, once the new rows are in: whatever
// another surface sets on the rendered nodes — preview chrome that the
// generated markup must never carry — is gone with the old body.
const PREVIEW_RENDERED_EVENT = 'preview-rendered';

// The preview document's own chrome. It is never exported — only the generated
// markup is — so these rules exist purely to make the surface usable.
//
// Every element gets a floor of 24px: one that renders nothing would otherwise
// be zero pixels tall, impossible to click, impossible to drop against. The
// same trap as the empty block placeholder in the canvas. A floor, never a
// size: an image or a button taller than that keeps its own height, or it
// spills over what follows it. Said twice, because the marked node is not
// always the same: a <td> in a flat block, where `min-height` does nothing and
// `height` is the floor, and a <div> in a column, where `height` would cut the
// element to 24px and `min-height` is the floor.
//
// An image with no source yet goes further: it is a starter too (marked by the
// generator, with no words to substitute), drawn here as a grey frame with a
// picture icon, at a size that reads as "an image goes here". The icon is the
// panel's secondary grey, 4:1 on the frame — past the 3:1 asked of an icon.
//
// The insertion line is an element of its own, absolutely positioned over the
// rows: above their content, so it shows across an image too, and out of the
// flow, so the rows never shift under the cursor the way a border would make
// them. It takes no pointer events, or it would become the drop target.
//
// Colours hold to WCAG AA on the white page (docs/UX_GUIDELINES.md): the
// theme's secondary blue #265090 (8:1) for what the drag draws — the line, the
// live empty zone — and the panel's greys for the rest, #616161 (6.2:1) for
// text and #757575 (4.6:1) for outlines, against the 4.5:1 asked of text and
// the 3:1 asked of UI. The accent #00acdc is 2.65:1 on white: fine as a fill
// behind text, too faint as a line or as text.
//
// A starter — the words a blank element shows here and nowhere else — is
// faded so it reads as a placeholder, not as content. Opacity rather than a
// colour, because it has to work on the button too: at 0.6, black text on white
// comes out #666 (5.7:1), and the default button's white on black the same.
const IMAGE_ICON =
  "url(\"data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg'" +
  " width='48' height='48' viewBox='0 0 24 24'%3E%3Cpath fill='%23757575'" +
  " d='M21 19V5a2 2 0 0 0-2-2H5a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0" +
  " 2-2zM8.5 13.5l2.5 3 3.5-4.5 4.5 6H5l3.5-4.5z'/%3E%3C/svg%3E\")";

const PREVIEW_DOCUMENT = [
  '<!DOCTYPE html><html><head><meta charset="utf-8" /><style>',
  'body{margin:0;padding:0;background:#ffffff;}',
  'table{border-collapse:collapse;}',
  'img{max-width:100%;}',
  // A row can be clicked and picked up: `grab` says the second, which a
  // pointer would not, and `grabbing` takes over once it is held.
  `[${ELEMENT_ATTRIBUTE}]{cursor:grab;min-height:24px;}`,
  `td[${ELEMENT_ATTRIBUTE}]{height:24px;}`,
  // …but a spacer, which is the height it is asked to be, however thin: it is
  // still reached from the element list. Same weight as the floor, and after
  // it, so it wins; the image starter's 120px is left alone.
  `[${TYPE_ATTRIBUTE}="spacer"]{min-height:0;}`,
  `td[${TYPE_ATTRIBUTE}="spacer"]{height:auto;}`,
  `[${ELEMENT_ATTRIBUTE}]:active,`,
  `body.${DRAGGING_CLASS} [${ELEMENT_ATTRIBUTE}]{cursor:grabbing;}`,
  `[${STARTER_ATTRIBUTE}]>table{opacity:0.6;}`,
  // Named on a cell too, to outrank the cell's floor above.
  `td[${STARTER_ATTRIBUTE}="image"],[${STARTER_ATTRIBUTE}="image"]{height:120px;`,
  `background:#eeeeee ${IMAGE_ICON} no-repeat center;}`,
  `[${STARTER_ATTRIBUTE}="image"] img{display:none;}`,
  `[${ELEMENT_ATTRIBUTE}].${SELECTED_CLASS}{`,
  'outline:2px solid #00acdc;outline-offset:-2px;}',
  // While dragging, every row shows where it begins and ends, so the insertion
  // point is read against a visible structure rather than guessed.
  `body.${DRAGGING_CLASS} [${ELEMENT_ATTRIBUTE}]:not(.${SELECTED_CLASS}){`,
  'outline:1px dashed #757575;outline-offset:-1px;}',
  `[${ELEMENT_ATTRIBUTE}].${MOVING_CLASS}{opacity:0.4;}`,
  `#${DROP_LINE_ID}{position:absolute;left:0;right:0;margin:0;`,
  `height:${DROP_LINE_HEIGHT}px;background:#265090;`,
  'pointer-events:none;z-index:2147483647;}',
  `#${EMPTY_DROP_ID}{`,
  'margin:24px;padding:32px 16px;border:2px dashed #757575;border-radius:4px;',
  'text-align:center;color:#616161;font:14px Arial,Helvetica,sans-serif;}',
  `body.${DRAGGING_CLASS} #${EMPTY_DROP_ID}{`,
  'border-color:#265090;color:#265090;}',
  // An empty column is a drop zone, at rest too, so a row just added shows:
  // dashed, with a floor so there is something to aim at. Only the empty one
  // — a column with content keeps the height of the email, or the preview
  // stops showing what will be sent. While something is being dragged, every
  // column shows its edges, and the one the drop would land in stands out.
  `.${COLUMN_CHROME_CLASS}:empty{min-height:40px;}`,
  `.${COLUMN_CHROME_CLASS}:empty,`,
  `body.${DRAGGING_CLASS} .${COLUMN_CHROME_CLASS}{`,
  'outline:1px dashed #757575;outline-offset:-1px;}',
  // A column is clicked to choose it, empty or not.
  `.${COLUMN_CHROME_CLASS}{cursor:pointer;}`,
  `.${ACTIVE_COLUMN_CLASS},.${ACTIVE_COLUMN_CLASS}:empty{`,
  'outline:2px solid #00acdc;outline-offset:-2px;}',
  `body.${DRAGGING_CLASS} .${COLUMN_TARGET_CLASS}{`,
  'outline:2px solid #265090;outline-offset:-2px;}',
  '</style></head><body></body></html>',
].join('');

module.exports = {
  SELECTED_CLASS,
  DRAGGING_CLASS,
  MOVING_CLASS,
  COLUMN_TARGET_CLASS,
  ACTIVE_COLUMN_CLASS,
  DROP_LINE_ID,
  DERIVED_STYLE_ID,
  DROP_LINE_HEIGHT,
  EMPTY_DROP_ID,
  PREVIEW_READY_FLAG,
  PREVIEW_READY_EVENT,
  PREVIEW_RENDERED_EVENT,
  PREVIEW_DOCUMENT,
};
