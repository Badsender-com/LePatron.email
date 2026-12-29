'use strict';

const ko = require('knockout');
const {
  isComposedBlock,
  isEmptySyntheticBlock,
} = require('../synthetic-blocks/block-state.js');
const { markedMarkup, targetOf } = require('./canvas-markup.js');
const { addClosedImages } = require('./closed-images.js');

// Composing a block in the email: what the editor's templates and the panel
// (vue/compositionPanelPlugin.js) share.
//
// The composed block's settings are ours, not Mosaico's: its own panel, built
// from the template, holds one button. So « Contenu » and « Styles » show our
// panel for such a block, and « Structure » is a tab only it has. For whoever
// may not compose, nothing changes: the server refuses their edits.

// Order of the panels in toolbox.tmpl.html: Blocks, Content, Style, Structure.
const TOOLS = Object.freeze({ BLOCKS: 0, CONTENT: 1, STYLE: 2, STRUCTURE: 3 });

/**
 * @param {Object} vm the editor view-model
 */
function compositionViewModel(vm) {
  // Set by the panel when it mounts: selects what a click in the canvas aimed at.
  vm.selectInComposition = null;

  // Set by the panel too: gives the texts and images of the open block, once
  // rendered, the tools that edit them in the canvas.
  vm.editInCanvas = null;

  // The block open in the panel, and what the canvas shows of it: its elements
  // still blank, its empty columns while the structure shows. Two observables,
  // so that typing renders this block again and none of the others. A null
  // markup shows the stored one.
  vm.openComposition = ko.observable(null);
  vm.openCompositionMarkup = ko.observable(null);

  vm.composesInPanel = ko.pureComputed(function () {
    const block = vm.selectedBlock();
    return Boolean(
      block && isComposedBlock(block) && vm.canComposeBlocks && vm.canComposeBlocks()
    );
  });

  vm.showsStructure = ko.pureComputed(function () {
    return (
      vm.composesInPanel() &&
      vm.selectedTool() === TOOLS.STRUCTURE &&
      !(vm.showGallery && vm.showGallery())
    );
  });

  // « Structure » goes with the composed block: on any other, « Contenu ».
  ko.computed(function () {
    if (vm.selectedTool() === TOOLS.STRUCTURE && !vm.composesInPanel()) {
      vm.selectedTool(TOOLS.CONTENT);
    }
  });

  // Whether the canvas shows more of a block than its stored markup.
  vm.isCompositionOpen = function (block) {
    return vm.openComposition() === ko.unwrap(block);
  };

  addClosedImages(vm);

  // Whether it is drawn from the composition: its elements still blank show,
  // its images alone when it is not open.
  vm.showsOpenComposition = function (block) {
    return Boolean(
      vm.isCompositionOpen(block)
        ? vm.openCompositionMarkup()
        : vm.closedCompositionMarkup(block)
    );
  };

  // Read by the `lpSyntheticBlock` binding, in the canvas only.
  vm.compositionMarkup = function (block, html) {
    const unwrapped = ko.unwrap(block);
    if (!isComposedBlock(unwrapped) || !vm.canComposeBlocks()) return html;
    if (vm.isCompositionOpen(unwrapped)) {
      const open = vm.openCompositionMarkup();
      if (open !== null) return open;
    }
    return markedMarkup(unwrapped, html);
  };

  // A click on a composed block: its content on arrival, or its structure when
  // it has none yet; the tab already open when the block already was.
  let revealed = null;
  vm.selectedBlock.subscribe(function (block) {
    if (ko.unwrap(block) !== revealed) revealed = null;
  });
  vm.revealComposition = function (block, evt) {
    const unwrapped = ko.unwrap(block);
    if (revealed !== unwrapped || vm.selectedTool() === TOOLS.BLOCKS) {
      revealed = unwrapped;
      vm.selectedTool(
        isEmptySyntheticBlock(unwrapped) ? TOOLS.STRUCTURE : TOOLS.CONTENT
      );
    }
    if (vm.selectInComposition) vm.selectInComposition(unwrapped, targetOf(evt));
  };
}

module.exports = { compositionViewModel, TOOLS };
