# A composed block is edited in the canvas, on the generator's markup

- Status: proposed (draft, from the [canvas composition spike](../plans/block-builder-canvas-composition-spike.md))
- Date: 2026-12-18

A composed block is edited in a modal today, which hides the blocks around it and none of whose tools are the canvas's: no image upload, gallery or image editor, a text field of its own. The canvas's tools all work on Knockout observables (`wysiwyg` on a text, `wysiwygImg` on an image's source, `$root.selectItem` for the panel), not on the template converter. So a composed block is edited **in the canvas**: the canvas renders it with the shared generator, marks each editable slot, and hands each one an observable bound with the canvas's own binding. What is stored and exported does not change.

## Decisions

- **One renderer.** The canvas renders a composed block with `generate`, the function that writes `builderHtml`, with every editable slot replaced by a token; the markup is parsed inert, each token is found, emptied, and its node gets the canvas binding for its slot. No Knockout template mirrors the generator's markup: the March proof of concept had two generators that drifted, and this keeps one.
- **An editing session per block.** The canvas holds the block's state as read, and one observable per editable slot. A change writes the sanitised value into the state, then `builderState` and `builderHtml` together, in one undo step. The canvas does not re-render the block from `builderHtml` while someone types: it re-renders only when the structure or a setting changes.
- **Which slots are edited in place is declared by the element's manifest,** with the tool that edits them: a rich text with the canvas's text editor, a plain text with a text editor that allows no formatting, an image's source with the canvas's image tool. Not by the slot's name.
- **A composed text gets the canvas's full text toolbar, and keeps what it writes.** The marketer edits a composed text as a template block's, with the same toolbar (`ext/utils/tinymce-config.js`). The text is still not stored raw, as a template block's is: a composed block ships byte for byte, past the inliner and the template's stylesheet, and the canvas shows it in the editor's own document. So the sanitiser (`rich-text.js`) widens to what the toolbar writes — paragraphs, superscript, subscript, coloured links, and spans holding only a closed list of style properties with checked values (colour, background, size, letter spacing, underline, strike-through) — and still drops everything else, the code button's output included. The generator gives paragraphs explicit margins, which the template's stylesheet does not reach, and moves to 1.2.0.
- **The composed block gets its own canvas binding.** The HTML code block keeps `syntheticBlock` and its DOMPurify neutralisation. The generator's markup escapes every value it renders, so the composed block's canvas rendering does not need that neutralisation; to be confirmed by a security review when built.
- **Two modes, so that filling in a block never recomposes it by mistake.** By default, the canvas edits a composed block's **content** in place (ADR 0040: texts, links, images), like a template block's, and nothing else: no handle, no drop zone, no setting of the composition. « Composer le bloc » enters a **focus mode** on that block: the rest of the canvas is veiled, the block keeps a visible frame, and the composition tools (rows, columns, elements, settings) appear only there. The mode is left with « Terminer » or Escape. Only whoever holds `block.compose` sees the entry to it.
- **A library entry stays a stamp, and says so when it is changed.** Changing a saved composed block in the library changes no email: each email holds its own copy (ADR 0027). Whoever changes the entry is told how many emails use it and that they will not be modified (« Ce bloc est utilisé dans N emails, ils ne seront pas modifiés »), counted from `libraryEntries` within the company and template. Updating an email from the library, or synchronising its copies, is out of scope: it will be thought through later, if it is wanted at all.
- **Nothing else changes after the editor.** Beyond the wider text, stored shape, server pipeline and export stay as ADR 0025 and 0027 set them: the editor still sends `builderState` + `builderHtml`, and the server still rebuilds the markup from the state.

## Considered Options

- **One mode, composition and content mixed in the canvas**: rejected. A writer filling in a reused block would be one drag away from changing its structure, and nothing would tell them which of the two they are doing.
- **Updating the emails that use a library entry when it changes** (the simplest-sounding V1): rejected for now. It would rewrite emails already sent or approved, and overwrite the content each email put into its copy.

- **Keeping the modal and making it larger or docked**: rejected. It still hides the email around the block, and it would need a second copy of every canvas tool.
- **A Knockout template per element, mirroring the generator's components**: rejected. It is a second renderer of the same markup, the drift the March review asked to remove.
- **A restricted toolbar on composed texts** (bold, italic, underline, links, `<br>`, what the sanitiser kept before): rejected by product decision (2026-12-18). It needed no generator change, but a marketer would meet two different text editors in one email.
- **Storing a composed text raw, as a template block's**: rejected. Its markup reaches the export and the canvas unprocessed, so the allow-list is what stands between a paste and the user's session.
- **Expressing a composition as native Mosaico blocks**: rejected. Mosaico declares a block's properties once per template; a composition holds a variable number of rows, columns and elements, which no block definition can declare.
- **Re-rendering the block from `builderHtml` on every change**: rejected. It destroys the text editor under the cursor.

## Consequences

- **The count of emails using an entry is the first reader of `libraryEntries`.** ADR 0027 keeps that field out of every response until usage statistics (#1546) decide who may see where an entry is used. The message needs only a number, to whoever may change the entry (`block-library.manage`), scoped by company and template; it reveals no email. Agreed for a first version (2026-12-18); the rights review checks it when built.

- **Content changed in the canvas reaches the server as a composition change** until ADR 0040 ships: someone without `block.compose` cannot save it. The two go together.
- **The modal's editing chrome moves into the editor's document.** Its classes (`lp-bb-*`) and its drag surface lived in an iframe; in the canvas they must be scoped, as the derived stylesheet already is.
- **The image tool only writes absolute URLs.** The generator refuses a `data:` source and a bare file name (`isSafeUrl`): an upload already ends with the absolute URL, but an image dragged from the gallery arrives as a file name and must be resolved before it is written, or the export ships the block without its image (seen in the spike).
- **The canvas follows `builderState`.** Undo and redo restore the block's properties one by one; the canvas re-renders from the state and recomputes the markup from it, so the two never disagree after an undo (seen out of step on an image in the spike).
