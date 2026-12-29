# A composed block's content is not its composition

- Status: proposed (draft, from the [canvas composition spike](../plans/block-builder-canvas-composition-spike.md))
- Date: 2026-12-18
- Amends: [ADR 0027](./0027-a-saved-composed-block-is-a-stamp-that-remembers-its-origin.md), on what `block.compose` judges
- Epic: #1909

ADR 0027 gave composing its own capability and said that a composed block's texts are content, the business of `mailing.edit-content`, but let the gate judge the whole block, texts included, until inline editing could tell the two apart. A composed block is often made to be reused: a generic block, saved in the library with placeholder words and images, that each email fills in. Whoever fills it in must change its texts, links and images without composing it again. So a composed block's **content** — what its elements say, where they link, which image they show — is edited with `mailing.edit-content`, in the canvas, as in a template block; its **composition** — rows, columns, which elements, in which order, and every setting that lays them out or styles them — stays behind `block.compose`. The right to compose judges the composition without the content.

## Decisions

- **The content is what the manifests declare.** A slot is content when it holds words — `translatableOf`: the `TEXT` and `RICH_TEXT` contexts and the `ATTR` slots marked `translatable` — or when its manifest marks it `content: true`. Today: a text's `content`; a button's `label` and `href`; an image's `src`, `alt` and `href`. Everything else is composition: colours, fonts, sizes, paddings, alignments, an image's width, a column's width, gutters, the block's own settings, and adding, removing or moving an element, a column or a row.
- **Translation keeps its own list.** `content: true` is a mark of its own because a link or an image source is content but is never translated: translation still sends `translatableOf` and nothing else.
- **The gate compares skeletons.** The skeleton of a composed block is its state as read (`parseState`), with every content slot emptied and the generator stamp (`gen`) left out, serialised. A composed block that is new or changed passes without `block.compose` when its skeleton is the skeleton of a composed block the email already stores, and its state is canonical (see below). Anything else is judged as before: a composition, which needs `block.compose`. Like the pair rule it refines, the test is membership in what the email stores, not position, so a writer may fill in a composed block they duplicated, or one they inserted from the library.
- **The content-only path accepts only a canonical state.** `serialiseState(parseState(state)) === state`, which is what the editor always writes. The server stores `builderState` as sent (ADR 0025), and reading drops what it does not know: without this, a key no reader uses would pass as "content only" and be carried from copy to copy. A state whose reading is not stable (a row id the reader replaces) is not canonical either, and falls back to the composition rule.
- **Content values are checked as they are rendered.** A link or an image source goes through the generator's URL check (`isSafeUrl`) and a rich text through its allow-list (`rich-text.js`), whoever wrote them: the content path grants nothing the generator would not already accept from the Block Builder.
- **The markup is rebuilt as for any changed block.** Nothing changes in the pipeline: a pair not already stored gets its `builderHtml` regenerated from its state by the server's generator. A content change on a block written by an older generator therefore also brings that generator's fixes, as translation already does. The editor says so on the first edit of such a block, as the Block Builder does when it reopens one (`rebuildsMarkup`).
- **The editor follows the same rule, from the same function.** The skeleton is computed in `packages/shared`, next to `judgedComposedPairsOf`, and the editor's stale-composition check (`stale-composition.js`) uses it too, so the editor and the server cannot disagree on what a composition change is.
- **In the editor, content is edited in the canvas with `mailing.edit-content`** ([ADR 0041](./0041-a-composed-block-is-edited-in-the-canvas-on-the-generator-s-markup.md)): texts with the canvas's text editor, images with its image tool, links where a template block's are edited. The Block Builder, and every composition setting, stays behind `block.compose`. A writer fills in a composed block from « Contenu », and sees neither « Structure » nor « Styles ».
- **The library is unchanged.** Saving a composed block to the library still asks for `block.compose` (ADR 0027): putting a composition in the library is composing for others, whatever changed in it.

## Considered Options

- **Keep judging the whole pair** (ADR 0027 as written): rejected. A writer could not fill in a generic block, nor fix a typo, and composed blocks would become the part of an email only some authors can finish.
- **Texts only, links and images as composition**: the first draft of this ADR, rejected by product decision (2026-12-18). A reusable block is filled in with its links and images as much as with its words, as a template block is.
- **Content as the translatable slots alone**: rejected with it. It would make a link translatable to make it editable; the two lists answer different questions.
- **Storing content apart from the composition** (two properties on the block): rejected. It changes the stored shape of every composed block, the translation extractor's patterns and the library, for a distinction the manifests already make on read.
- **Comparing raw JSON with the content blanked, without reading the state**: rejected. It would need its own walk of the stored shape, `v: 1` and `v: 2`, beside the one every reader uses, and it would refuse a state the editor rewrote, whose defaults and stamp differ from what was stored.

## Consequences

- **A writer can empty a text or remove an image**, and an empty element is not sent (ADR 0025, generator 1.1.0): a paragraph or an image can disappear from a composed block, as a text can be emptied in a template block. Accepted; the element stays in the state, and the Block Builder shows it as « vide ».
- **An image keeps the width the composition gave it.** Changing the source is content; the width is a setting. A new image is fitted to the column's width (`fitWidth`), as in the Block Builder.
- **AI corrections could use the same path later.** The AI panel does not read composed blocks yet (ADR 0011); when it does, a correction is a content change and needs no new right.
- **ADR 0027 and the `BLOCK_COMPOSE` comment in `roles.js`** say the gate judges texts too "until inline editing"; both are updated when this ships.

## MCP exposure

Not exposed: no MCP tool writes an email's content (ADR 0025). The day one does, a composed block's content follows this rule, with no right of its own.
