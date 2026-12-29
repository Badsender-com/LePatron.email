'use strict';

const ko = require('knockout');
const { SYNTHETIC_BLOCK_BINDING } = require('../ext/synthetic-blocks/constants.js');
const {
  neutralizeHtmlForPreview,
} = require('../ext/synthetic-blocks/neutralize-html.js');
const {
  withoutImageTokens,
} = require('../ext/composition-panel/slot-template.js');
const {
  registerMarkup,
} = require('../ext/synthetic-blocks/export-substitution.js');

// Renders the raw markup of either synthetic block — the pasted markup of an
// "HTML code" block, or the generated markup of a composed one. One binding for
// both: what it does depends on the rendering mode, never on which block asked.
//
// Modelled on `virtualHtml` (bindings/virtuals.js): `init` is Knockout's own
// `html` init, which returns `{ controlsDescendantBindings: true }`, so Knockout
// never applies bindings to the injected nodes — a `data-bind` inside pasted
// markup stays inert.
//
// In the canvas (`templateMode === 'wysiwyg'`) the markup is neutralized before
// being injected, because that DOM is the editor's own document and same-origin
// with the user's session. The export frame built by viewModel.exportHTML
// renders an inert marker instead, swapped back for the raw bytes at the end of
// the export, so the downloaded HTML, the test send and the ESP exports keep the
// markup exactly as pasted. Any other mode gets the neutralized markup too.
//
// The neutralized markup is derived on the fly and never written back to the
// model: the stored value stays the pasted markup, byte for byte.
// A link in the canvas is something to look at, not to follow: a composed
// button with no URL yet is `href="#"`, and following it opened the editor
// again in another tab. Cancelled without stopping the click, so the block is
// still selected by it. A middle click opens the link in a new tab just the
// same, through `auxclick` rather than `click`: cancelled the same way.
const LINK_EVENTS = ['click', 'auxclick'];

// The markup of a composition edited in the canvas, and by what, as last
// rendered. While one types in it the block changes at each key and this does not: the canvas is left alone, with
// the text editor under the cursor (ext/composition-panel/slot-template.js).
const RENDERED = 'lpRenderedComposition';

function renderComposition(element, { markup, edit }, bindingContext) {
  const last = ko.utils.domData.get(element, RENDERED);
  if (last && last.markup === markup && last.edit === edit) return;
  ko.utils.domData.set(element, RENDERED, { markup, edit });
  ko.utils.setHtml(
    element,
    withoutImageTokens(
      neutralizeHtmlForPreview(markup, undefined, { composition: true })
    )
  );
  if (edit) ko.ignoreDependencies(edit, null, [element, bindingContext]);
}

function keepLinksInPlace(event) {
  const link =
    event.target && event.target.closest && event.target.closest('a');
  if (link) event.preventDefault();
}

/** What of a composed block is edited here, open in the panel or not. */
function editedComposition(root, block) {
  const open = root.isCompositionOpen(block);
  const markup = open
    ? root.openCompositionMarkup()
    : root.closedCompositionMarkup(block);
  if (!markup) return null;
  return { markup, edit: open ? root.editInCanvas : root.editClosedImages };
}

ko.bindingHandlers[SYNTHETIC_BLOCK_BINDING] = {
  init: function (element, valueAccessor, allBindings, viewModel, context) {
    if (context && context.templateMode === 'wysiwyg') {
      LINK_EVENTS.forEach((type) =>
        element.addEventListener(type, keepLinksInPlace)
      );
    }
    return ko.bindingHandlers.html.init.apply(this, arguments);
  },
  update: function (
    element,
    valueAccessor,
    allBindingsAccessor,
    viewModel,
    bindingContext
  ) {
    const isCanvas =
      bindingContext && bindingContext.templateMode === 'wysiwyg';
    const html = ko.utils.unwrapObservable(valueAccessor());

    let rendered;
    if (isCanvas) {
      // A composed block shows its elements marked, and what the panel is
      // composing (ext/composition-panel/view-model.js).
      const root = bindingContext.$root;
      const composition = Boolean(root && root.compositionMarkup);
      const edited =
        composition && editedComposition(root, bindingContext.$data);
      if (edited) {
        renderComposition(element, edited, bindingContext);
        return;
      }
      ko.utils.domData.set(element, RENDERED, undefined);
      rendered = neutralizeHtmlForPreview(
        composition ? root.compositionMarkup(bindingContext.$data, html) : html,
        undefined,
        { composition }
      );
    } else {
      // During an export, render an inert marker and let the raw bytes be swapped
      // back at the end of the cascade, so the markup never goes through the DOM
      // or the shared regexes. Outside an export there is no session and the
      // markup is rendered directly, exactly as before.
      //
      // Outside both, the markup is neutralized as in the canvas: no rendering
      // path is known to reach this today, and one added later must not get raw
      // markup into the editor's document by default.
      const marker = registerMarkup(html);
      rendered = marker === null ? neutralizeHtmlForPreview(html) : marker;
    }

    return ko.bindingHandlers.html.update(element, function () {
      return rendered;
    });
  },
};
ko.virtualElements.allowedBindings[SYNTHETIC_BLOCK_BINDING] = true;
