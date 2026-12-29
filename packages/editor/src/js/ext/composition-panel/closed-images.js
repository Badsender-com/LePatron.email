'use strict';

const ko = require('knockout');
const { BLOCK_BUILDER_BLOCK } = require('../synthetic-blocks/block-types.js');
const { isComposedBlock } = require('../synthetic-blocks/block-state.js');
const { canvasImage } = require('./canvas-image.js');
const { slotOf, withImageTokens } = require('./slot-template.js');
const { refusalOf, writeToBlock } = require('./store-composition.js');
const {
  generate,
  ELEMENT_ATTRIBUTE,
} = require('../../../../../shared/block-builder/generate.js');
const {
  parseState,
  serialiseState,
} = require('../../../../../shared/block-builder/state.js');
const {
  elementsOfState,
} = require('../../../../../shared/block-builder/composition.js');

// The images of a composed block that is not the selected one. They take a drop
// and show their tools like those of any other block, without the block being
// opened in the panel first: each writes the block itself, in one step.

// Never what is selected: a click selects the block, which opens it.
const CLOSED_ITEM = 'composition-closed';

const holdsImage = (element) => {
  const slot = slotOf(element);
  return Boolean(slot && slot.tool === 'image');
};

/**
 * @param {Object} vm the editor view-model
 */
function addClosedImages(vm) {
  // Between the two writes of a block, its markup is not what its state
  // generates: read then, the image dropped on would be rendered again under
  // the pointer.
  let writing = false;
  const markups = new WeakMap();

  const readState = (block) =>
    parseState(ko.unwrap(block[BLOCK_BUILDER_BLOCK.stateProperty]));

  function markupOf(block) {
    const html = ko.unwrap(block[BLOCK_BUILDER_BLOCK.htmlProperty]) || '';
    const state = readState(block);
    if (!state || !elementsOfState(state).some(holdsImage)) return null;
    // An older generator's markup: the canvas shows what is sent.
    if (!writing && generate(state) !== html) return null;
    return generate(withImageTokens(state), { elementIds: true });
  }

  /**
   * The markup of a closed block, a token in each of its images; null when it
   * has none to edit there.
   *
   * @param {Object} block
   * @returns {string|null}
   */
  vm.closedCompositionMarkup = function (block) {
    const unwrapped = ko.unwrap(block);
    if (!isComposedBlock(unwrapped) || !vm.canComposeBlocks()) return null;
    if (vm.isCompositionOpen(unwrapped)) return null;
    if (!markups.has(unwrapped)) {
      markups.set(unwrapped, ko.pureComputed(() => markupOf(unwrapped)));
    }
    return markups.get(unwrapped)();
  };

  function write(block, id, src) {
    const state = readState(block);
    const image =
      state && elementsOfState(state).find((element) => element.id === id);
    if (!image || image.src === src) return;
    image.src = src;
    const html = generate(state);
    const serialised = serialiseState(state);
    if (refusalOf(state, html, serialised)) {
      vm.notifier.error(vm.t('block-builder-too-large'));
      return;
    }
    vm.startMultiple();
    writing = true;
    try {
      writeToBlock(block, html, serialised);
    } finally {
      writing = false;
      vm.stopMultiple();
    }
  }

  // Before the image's own handlers, which would select it in a block that its
  // opening is about to render again.
  function onClick(block, event) {
    const tool = event.target.closest('.tool');
    // Uploading goes on in the picker, writing here when it is done. The image
    // is removed or edited on the spot.
    if (tool && tool.classList.contains('upload')) event.stopPropagation();
    if (tool && !tool.classList.contains('gallery')) return;
    event.stopPropagation();
    vm.selectBlock(block);
    vm.revealBlockSettings(block, event);
    if (tool) vm.showGallery(true);
  }

  function editImage(rendered, block, context) {
    const id = rendered.getAttribute(ELEMENT_ATTRIBUTE);
    const read = () => {
      const state = readState(block);
      const element =
        state && elementsOfState(state).find((each) => each.id === id);
      return element && holdsImage(element) ? element.src || '' : null;
    };
    const value = read();
    const node = value !== null && rendered.querySelector('img');
    if (!node) return;
    const edited = canvasImage({
      node,
      context,
      value,
      write: (src) => write(block, id, src),
      item: CLOSED_ITEM,
      imagesUrl: vm.metadata ? vm.metadata.imagesUrl.images : '',
    });
    edited.host.addEventListener(
      'click',
      (event) => onClick(block, event),
      true
    );
    ko.computed({
      read() {
        const src = read();
        if (src !== null) edited.set(src);
      },
      disposeWhenNodeIsRemoved: edited.host,
    });
  }

  /**
   * Called by the canvas each time it has rendered a closed block.
   *
   * @param {HTMLElement} root what it rendered into
   * @param {Object} context its binding context
   */
  vm.editClosedImages = function (root, context) {
    root
      .querySelectorAll(`[${ELEMENT_ATTRIBUTE}]`)
      .forEach((rendered) => editImage(rendered, context.$data, context));
  };
}

module.exports = { addClosedImages };
