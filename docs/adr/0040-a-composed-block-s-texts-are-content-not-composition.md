# A composed block's texts are content, not composition

- Status: proposed (draft, from the [inline text spike](../plans/block-builder-canvas-composition-spike.md))
- Date: 2026-12-18
- Amends: [ADR 0027](./0027-a-saved-composed-block-is-a-stamp-that-remembers-its-origin.md), on what `block.compose` judges

ADR 0027 gave composing its own capability and said that a composed block's texts are content, the business of `mailing.edit-content`, but let the gate judge the whole block, texts included, until inline editing could tell the two apart. The server can already tell them apart: each element's manifest declares which of its slots hold words (`translatableOf`, the list translation has used from the start). So the right to compose now judges **the composition without its texts**: a composed block whose only change is in those slots passes for whoever may save the email, and editing a composed block's text moves out of the Block Builder into the canvas, as for a template block.

## Decisions

- **A text is what the manifest says is words.** The slots `translatableOf` returns: the `TEXT` and `RICH_TEXT` contexts, and the `ATTR` slots marked `translatable`. Today: a text's `content`, a button's `label`, an image's `alt`. One list for translation and for the gate, so a slot cannot be words for one and layout for the other. A URL, a colour, a size, an alignment, a width are composition, whatever they are called.
- **The gate compares skeletons.** The skeleton of a composed block is its state as read (`parseState`), with every text slot emptied and the generator stamp (`gen`) left out, serialised. A composed block that is new or changed passes without `block.compose` when its skeleton is the skeleton of a composed block the email already stores, and its state is canonical (see below). Anything else is judged as before: a composition, which needs `block.compose`. Like the pair rule it refines, the test is membership in what the email stores, not position, so a writer may change the texts of a composed block they duplicated.
- **The text-only path accepts only a canonical state.** `serialiseState(parseState(state)) === state`, which is what the editor always writes. The server stores `builderState` as sent (ADR 0025), and reading drops what it does not know: without this, a key no reader uses would pass as "texts only" and be carried from copy to copy. A state whose reading is not stable (a row id the reader replaces) is not canonical either, and falls back to the composition rule.
- **The markup is rebuilt as for any changed block.** Nothing changes in the pipeline: a pair not already stored gets its `builderHtml` regenerated from its state by the server's generator. A text change on a block written by an older generator therefore also brings that generator's fixes, as translation already does. The editor says so on the first edit of such a block, as the Block Builder does when it reopens one (`rebuildsMarkup`).
- **The editor follows the same rule, from the same function.** The skeleton is computed in `packages/shared`, next to `judgedComposedPairsOf`, and the editor's stale-composition check (`stale-composition.js`) uses it too, so the editor and the server cannot disagree on what a composition change is.
- **In the editor, texts are edited in the canvas with `mailing.edit-content`.** The Block Builder stays behind `block.compose`. A writer sees the texts of a composed block as editable and does not see « Composer le bloc ».
- **The library is unchanged.** Saving a composed block to the library still asks for `block.compose` (ADR 0027): putting a composition in the library is composing for others, whatever changed in it.

## Considered Options

- **Keep judging the whole pair** (ADR 0027 as written): rejected. The writer, who edits every text of a template block, could not fix a typo in a composed one, and composed blocks would become the part of an email only some authors can finish.
- **A separate list of "content" slots, distinct from the translatable ones**: not now. It would be the way to treat a button's link or an image's source as content, as they are in a template block, but nothing asks for it yet and a second list can drift from the first. The question is open (see the spike); if it is answered yes, it gets a manifest flag of its own (`content: true`), since a URL is content but never translated.
- **Storing texts apart from the composition** (two properties on the block): rejected. It changes the stored shape of every composed block, the translation extractor's patterns and the library, for a distinction the manifests already make on read.
- **Comparing raw JSON with the texts blanked, without reading the state**: rejected. It would need its own walk of the stored shape, `v: 1` and `v: 2`, beside the one every reader uses, and it would refuse a state the editor rewrote, whose defaults and stamp differ from what was stored.

## Consequences

- **A writer can empty a text**, and an empty element is not sent (ADR 0025, generator 1.1.0): a paragraph can disappear from a composed block the way a text can be emptied in a template block. Accepted; it stays in the state, and the Block Builder shows it as « vide ».
- **A text in a rich text carries its links.** `<a href>` is part of the `RICH_TEXT` value, sanitised by the allow-list (`rich-text.js`), so a writer may add or change a link inside a text, as in a template block, but not a button's link.
- **The canvas renders a composed block from its state when it is edited**, with the generator's element ids (`data-lp-el`), and lets that attribute alone through the canvas neutralisation, for the composed block only. The HTML code block keeps the current rule: no `data-*` at all. To be checked by a security review when built.
- **AI corrections could use the same path later.** The AI panel does not read composed blocks yet (ADR 0011); when it does, a correction is a text change and needs no new right.
- **ADR 0027 and the `BLOCK_COMPOSE` comment in `roles.js`** say the gate judges texts too "until inline editing"; both are updated when this ships.
