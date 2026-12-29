# A composed block is edited in the canvas, on the generator's markup

- Status: proposed (draft, from the [canvas composition spike](../plans/block-builder-canvas-composition-spike.md))
- Date: 2026-12-18, revised 2026-12-29 (three tabs instead of a focus mode)
- Epic: #1909

A composed block is edited in a modal today, which hides the blocks around it and none of whose tools are the canvas's: no image upload, gallery or image editor, a text field of its own. The canvas's tools all work on Knockout observables (`wysiwyg` on a text, `wysiwygImg` on an image's source, `$root.selectItem` for the panel), not on the template converter. So a composed block is edited **in the canvas**: the canvas renders it with the shared generator, marks each editable slot, and hands each one the canvas's own tool. What is stored and exported does not change. It is composed from the left panel, in three tabs — content, structure, styles — with no mode to enter and nothing to apply.

## Decisions

- **One renderer.** The canvas renders a composed block with `generate`, the function that writes `builderHtml`, with every editable slot replaced by a token; the markup is parsed inert, each token is found, emptied, and its node gets the canvas's tool for its slot. No Knockout template mirrors the generator's markup: the March proof of concept had two generators that drifted, and this keeps one.
- **An editing session per block.** The panel holds the block's state as read, and each editable slot reads and writes it. A change writes the sanitised value into the state, then `builderState` and `builderHtml` together, in one undo step. The canvas does not re-render the block from `builderHtml` while someone types: it re-renders only when the structure or a setting changes.
- **Which slots are edited in place is declared by the element's manifest,** with the tool that edits them: a rich text with the canvas's text editor, a plain text with a text editor that allows no formatting, an image's source with the canvas's image tool. Not by the slot's name.
- **A composed text gets the canvas's full text toolbar, and keeps what it writes.** The marketer edits a composed text as a template block's, with the same toolbar (`ext/utils/tinymce-config.js`), less its code button and its AI button, which works on a template block's fields. The text is still not stored raw, as a template block's is: a composed block ships byte for byte, past the inliner and the template's stylesheet, and the canvas shows it in the editor's own document. So the sanitiser (`rich-text.js`) widens to what the toolbar writes — paragraphs, superscript, subscript, coloured links, and spans holding only a closed list of style properties with checked values (colour, background, size, letter spacing, underline, strike-through) — and still drops everything else. The generator gives paragraphs explicit margins, which the template's stylesheet does not reach, and moves to 1.2.0.
- **The canvas still neutralises what it shows.** A composed block is rendered through the same binding as the HTML code block, and DOMPurify, before its slots are given their tools. The generator escapes every value it writes, but the canvas is the editor's own document: one more check costs little.
- **Three tabs instead of a mode.** Selecting a composed block opens « Réglages » on it, with the two sub-tabs a template block has and one of its own: « Contenu » (what its elements say, where they link, which image they show), « Structure » (what can be added, the tree of rows, columns and elements, the shape of a row) and « Styles » (the settings of the element, of its row, of the block). It opens on « Contenu », or on « Structure » when the block holds nothing yet. Filling in a block and recomposing it stay apart because they are different tabs, not because one has to be entered and left.
- **A light veil, in « Structure » only.** While that tab shows, the rest of the email is veiled and out of reach and the block's own toolbar is hidden, so that moving an element is not mistaken for moving the block. A click on the veil goes back to « Contenu ». The other two tabs leave the canvas as it is.
- **Everything applies at once, and undo is the way back.** The panel writes `builderState` and `builderHtml` on every change, as a template block's settings do: no « Appliquer », no « Annuler ». One gesture is one step of the editor's undo: a press, a drop, a run of typing in one field. An undo is read back into the panel, and the selection is kept.
- **The panel is for whoever holds `block.compose`.** For anyone else a composed block stays as it is today, until ADR 0040 gives them its content: « Contenu » alone, no « Structure » nor « Styles ».
- **The panel reuses the Block Builder's operations and settings**, not a copy of them: both run the same code on the same state, for as long as the modal exists.
- **The interface first, the modal last.** The panel ships before the content is editable in the canvas, and the modal stays reachable from the block's toolbar until dragging in the canvas replaces the last thing only it does. It is then removed.
- **Saving a composed block is saving any block: a snapshot.** It copies the block as it is at that moment, and nothing ties the two together afterwards: changing the block in the email changes no library entry, and no entry changes an email (ADR 0027). The editor offers no « update this entry ». The library origin ADR 0027 keeps on the block stays a trace nobody sees, for statistics.
- **Nothing else changes after the editor.** Beyond the wider text, stored shape, server pipeline and export stay as ADR 0025 and 0027 set them: the editor still sends `builderState` + `builderHtml`, and the server still rebuilds the markup from the state.

## Considered Options

- **A focus mode** (« Composer le bloc » veils the canvas and shows the composition tools, « Terminer » leaves): the first draft of this ADR, replaced by product decision (2026-12-28). It kept the modal's main fault, a place to enter and leave with its own way to apply or cancel, for a separation the tabs already make.
- **Content and composition mixed in one panel**: rejected. Whoever fills in a reused block would be one drag away from changing its structure, and nothing would tell them which of the two they are doing.
- **Updating the library entry a block came from**, with a message counting the emails that use it: the first draft of this ADR, dropped by product decision (2026-12-29). It made sense while a composition was opened, edited and applied; composed in the email, a block is always being changed, and a parent-child link between it and its entry would be one more thing to explain, for this kind of block alone.
- **Keeping the modal and making it larger or docked**: rejected. It still hides the email around the block, and it would need a second copy of every canvas tool.
- **A Knockout template per element, mirroring the generator's components**: rejected. It is a second renderer of the same markup, the drift the March review asked to remove.
- **A restricted toolbar on composed texts** (bold, italic, underline, links, `<br>`, what the sanitiser kept before): rejected by product decision (2026-12-18). It needed no generator change, but a marketer would meet two different text editors in one email.
- **Storing a composed text raw, as a template block's**: rejected. Its markup reaches the export and the canvas unprocessed, so the allow-list is what stands between a paste and the user's session.
- **Expressing a composition as native Mosaico blocks**: rejected. Mosaico declares a block's properties once per template; a composition holds a variable number of rows, columns and elements, which no block definition can declare.
- **Re-rendering the block from `builderHtml` on every change**: rejected. It destroys the text editor under the cursor.

## Consequences

- **Content changed in the canvas reaches the server as a composition change** until ADR 0040 ships: someone without `block.compose` cannot save it. The two go together.
- **The modal's editing chrome moves into the editor's document.** Its classes (`lp-bb-*`) and its drag surface lived in an iframe; in the canvas they must be scoped, as the derived stylesheet already is.
- **The image tool only writes absolute URLs.** The generator refuses a `data:` source and a bare file name (`isSafeUrl`): an upload already ends with the absolute URL, but an image dragged from the gallery arrives as a file name and must be resolved before it is written, or the export ships the block without its image (seen in the spike).
- **The canvas follows `builderState`.** Undo and redo restore the block's properties one by one; the canvas re-renders from the state and recomputes the markup from it, so the two never disagree after an undo (seen out of step on an image in the spike).
- **The canvas marks a composed block's elements, for whoever may compose it.** The generator's editing marks (`data-lp-*`) let a click in the canvas name an element. They are rendered in the canvas only, never stored nor exported, and only when the stored markup is what the generator writes today: otherwise the canvas shows the stored markup.
- **The email's own settings are not shown while a composed block is.** The panel takes the place of the page, tracking and CSS sections, which come back once the block is deselected.

## MCP exposure

Not exposed: later, if ever. No MCP tool writes an email's content (ADR 0025), and composing in the canvas is a visual manipulation done in the browser.
