# Composed blocks: where the data goes

One page to follow the data of a composed block from the Block Builder to the exported email. It is a map, not a decision record: the _why_ lives in [ADR 0025](./adr/0025-composed-blocks-hold-rows-of-columns.md) (rows, stored shape, derived stylesheet, rights) and [ADR 0027](./adr/0027-a-saved-composed-block-is-a-stamp-that-remembers-its-origin.md) (saved blocks, library origin, `block.compose`), and the words in [GLOSSARY.md](../GLOSSARY.md) (Composed block, Composition, Saved block, Library origin, Generated CSS, Head CSS). When this page and an ADR disagree, the ADR wins and this page is out of date.

## The overview

```mermaid
flowchart LR
  subgraph Editor
    M[Block Builder modal] -- Apply --> B[(composed block<br/>builderState + builderHtml)]
    L[Library list] -- refreshForInsertion --> B
    B --> C[Canvas: neutralised markup<br/>+ scoped head CSS]
    B --> X[exportHTML: marker, then raw bytes<br/>+ exported head CSS]
  end
  subgraph Server
    P[normalizeAndGuardSyntheticContent]
    P --> DB[(Mailing.data<br/>+ libraryEntries)]
    P --> PB[(PersonalizedBlock.content)]
    T[Translation] --> DB
  end
  B -- PUT /mailings/:id/mosaico --> P
  B -- save to library --> P
  PB -- list, filtered by library-offers --> L
```

## 1. What a composed block holds

A composed block is a Mosaico block of type `blockBuilderBlock`, declared once for the editor and the server in `packages/shared/synthetic-blocks.js` (`BLOCK_BUILDER_BLOCK`). It sits in `mailing.data` like any template block, and carries three properties of its own:

| Property        | Content                                                                        | Written by                                                    | Read by                                                                  |
| --------------- | ------------------------------------------------------------------------------ | ------------------------------------------------------------- | ------------------------------------------------------------------------ |
| `builderState`  | The composition, as a **JSON string** `{ v, gen, block, elements \| rows }`    | The modal (`serialiseState`), the translation                 | The modal, the server's rebuild, the derived stylesheet                  |
| `builderHtml`   | The markup generated from that state                                           | The modal (`generate`), then **always checked by the server** | The canvas, the export                                                   |
| `libraryOrigin` | Id of the library entry the block was inserted from; absent when composed here | The library list at insertion                                 | The server only, to derive `libraryEntries`. Never shown, never exported |

- **Why a string and not an object.** Mosaico's `checkModel` walks stored content property by property and flags a type mismatch as an obsolete template. An opaque string short-circuits that. See the header of `packages/shared/block-builder/state.js`.
- **`v`** says the stored shape (`1` flat list of elements, `2` rows of columns); **`gen`** is the generator version that wrote the markup (`GENERATOR_VERSION` in `generate.js`, `1.1.0` today). The rules for each are in ADR 0025, "Stored shape" and "Generator 1.1.0".
- **The names are not arbitrary.** None of them matches the translation extractor's patterns (`/content$/i`, `/text$/`…), so the markup and the JSON are never sent to the LLM as prose. Renaming one is a migration, not a refactor.
- **What is never stored**: the derived stylesheet. It is recomputed from the states at each export and canvas render.

## 2. In the editor

**Composing.** `badsender-widget-block-builder.js` opens the modal (`vue/components/block-builder-modal/`) when the template flag `blockBuilderEnabled` is on and the user holds `block.compose`. The modal reads the state (`readState`), works on rows in memory, and on Apply writes both properties in one undo step: `builderState = serialiseState(state)` (stamped with the current `gen`) and `builderHtml = generate(state)`. It refuses an apply that the server would refuse (too large, more than 50 rows), so a bad composition never reaches the autosave.

**Showing it on the canvas.** The `syntheticBlock` binding (`bindings/synthetic-block.js`) renders `builderHtml` neutralised (`neutralize-html.js`). The derived rules are added to the editor document, scoped to the canvas (`ext/head-css/canvas-preview.js`, `scope-css.js`), following the same rule as the export.

**Inserting from the library.** The list (`vue/components/personalized-blocks-list/palette-entry.js`) runs every composed entry through `refreshForInsertion` (`shared/block-builder/refresh.js`): markup regenerated with the current generator, `gen` moved forward, composition kept as written. It then sets `libraryOrigin` to the entry's id. The palette also adds `blockInformation`, a separate snapshot of the entry, which the loader strips before `checkModel` (ADR 0027, "Consequences").

## 3. On the server: one pipeline for two writes

A composed block reaches the database through exactly two writes, and both call `normalizeAndGuardSyntheticContent` (`packages/server/mailing/synthetic-content-pipeline.js`):

- the email save, `PUT /mailings/:mailingId/mosaico` (`mailing.controller.js`, `updateMosaico`), which writes `mailing.data`;
- the block library (`personalized-blocks/personalized-block-service.js`), which writes `PersonalizedBlock.content`.

The steps, in order (the file's header explains why the order matters):

1. **Sizes** of each block and of the whole synthetic content (`synthetic-block-sizes.js`), on what the request sent.
2. **Template flag** (`builder-block-integrity.js`, `assertComposedBlocksAllowed`): with `blockBuilderEnabled` off, only composed blocks already stored byte for byte (or empty) pass.
3. **Rebuild** (`builder-block-integrity.js`, `rebuildComposedMarkup`): every composed block whose `builderState` + `builderHtml` pair is not already stored on the email gets its `builderHtml` regenerated from its state, with the shared generator. The server never trusts the editor's markup. A state it cannot read is refused (`BLOCK_BUILDER_STATE_UNREADABLE`), never rebuilt into nothing. A pair already stored is left alone, so a newer generator never changes a validated email behind its author's back.
4. **Sizes again**, on what will actually be stored.
5. **Flags** of every synthetic block, on that stored content (`synthetic-block-guard.js`).
6. **Right to compose** (`compose-gate.js`): a new or changed pair needs `block.compose`. When the editor says its blocks are as it loaded them (`composedBlocksAsLoaded`), the refusal becomes `BLOCK_BUILDER_STALE`: someone else changed the block meanwhile.

`builderState` itself is stored **as sent**, never normalised (ADR 0025): only the markup is regenerated.

**After the pipeline, on the email.** The mailing model derives `libraryEntries` (`mailing/library-entries.js`, hooked in `mailing.schema.js`) at every write of `data`: the distinct, valid `libraryOrigin` ids of its composed blocks, indexed, unselected and dropped from every response. The same hook removes the empty `libraryOrigin` that `checkModel` adds on reopening. Duplicating or copying an email goes through the same hook.

**After the pipeline, in the library.** A saved block (`PersonalizedBlock`, `personalized-block-schema.js`) stores one block in `content` (a `Mixed` field), plus `name`, `category`, `_group`, `_user`, `_template`. `library-content.js` enforces that a synthetic block sits only at the root of `content`, and drops `blockInformation` and `libraryOrigin` before storing: a new entry must not name the entry it was copied from. When the list is read, `library-offers.js` hides composed entries while the template flag is off, from users without `block.compose`, and when their state is unreadable. Hidden, never deleted.

**Translation.** `translation/builder-block-texts.js` extracts the texts from `builderState`, writes the translated state back with `serialiseState`, and rebuilds `builderHtml` with the same generator. Only the prose leaves the server; the markup never does.

## 4. At export

The export ships `builderHtml` byte for byte, plus one stylesheet in the `<head>`.

- **Markup** (`ext/synthetic-blocks/export-substitution.js`): `viewModel.exportHTML` opens a substitution session; during it the binding renders an inert marker `@@LPHTMLBLOCK_<nonce>_<n>@@` instead of the markup, and the raw string is put back as the **last** step of the export cascade in `viewmodel.js`. The markup is therefore never parsed by the DOM nor touched by the cascade's regexes. `strip-empty-blocks.js` removes the root left by an empty block.
- **Stylesheet** (`packages/shared/head-css/exported-head-css.js`, `exportedHeadCss`): the derived rules computed from every `builderState` (`block-stylesheet.js`), always kept; then the author's head CSS, only while the email holds an HTML code block. Derived first, author last. The editor collects the inputs in `ext/head-css/exported-css.js`, the server in `mailing/head-css-export.js` for the copies it renders itself (a translated duplicate's `previewHtml`). One rule, two collectors.

## Where to change what

| You want to change…                    | Start from                                                     | Then check                                                                |
| -------------------------------------- | -------------------------------------------------------------- | ------------------------------------------------------------------------- |
| The markup an element or a row renders | `shared/block-builder/components/`, `generate.js`              | Bump `GENERATOR_VERSION`; stored blocks keep their markup until reapplied |
| The stored shape of a composition      | `shared/block-builder/state.js`, `composition.js`              | ADR 0025 "Stored shape": rollbacks, `v: 1` kept when possible             |
| A rule of the derived stylesheet       | `generated-classes.js`, `block-stylesheet.js`, `stylesheet.js` | Closed list, `lp-` prefix, never a stored value                           |
| Who may compose, save or insert        | `compose-gate.js`, `library-offers.js`, the widget             | [rights-review.md](./agents/rights-review.md), editor **and** server      |
| A new property on the composed block   | `shared/synthetic-blocks.js` and the injected definition       | Declare it, or `checkModel` deletes it; translation patterns              |
| Anything written to `mailing.data`     | `synthetic-content-pipeline.js`                                | Both writes (email save and library) go through it                        |
