/**
 * @jest-environment jsdom
 */

'use strict';

// The images of a composed block that is not selected: they take a drop like
// those of the other blocks, without the block being opened first.

jest.mock(
  'knockoutjs-reactor',
  () => {
    require('ko-reactor/dist/ko-reactor.min.js');
    return {};
  },
  { virtual: true }
);

const ko = require('knockout');
const createDOMPurify = require('dompurify');

window.DOMPurify = createDOMPurify(window);

require('../../../packages/editor/src/js/bindings/synthetic-block.js');
require('../../../packages/editor/src/js/bindings/blocks.js');
const {
  openPanel,
  closePanels,
  composition,
  text,
} = require('./composition-helpers.js');
const {
  parseState,
} = require('../../../packages/shared/block-builder/state.js');
const {
  generate,
} = require('../../../packages/shared/block-builder/generate.js');
const {
  elementsOfState,
} = require('../../../packages/shared/block-builder/composition.js');

const IMAGES = 'https://app.test/api/images/';
const A = 'https://x.test/a.png';
const image = (id, src) => ({ id, type: 'image', src });

let images;

beforeEach(() => {
  images = [];
  ko.bindingHandlers.wysiwygImg = {
    init(node, valueAccessor) {
      images.push(valueAccessor());
      node.innerHTML =
        '<i class="tool delete"></i><i class="tool upload"></i>' +
        '<i class="tool gallery"></i><b class="picture"></b>';
      return { controlsDescendantBindings: true };
    },
  };
});
afterEach(closePanels);

/** The block in the canvas, not selected. */
function showClosed(state, options) {
  const opened = openPanel(state, options);
  const { vm, panel, block } = opened;
  panel.openBlock(null);
  vm.selectedBlock(null);
  vm.metadata = { imagesUrl: { images: IMAGES } };
  vm.notifier = { error: jest.fn() };
  vm.selectBlock = jest.fn((selected) => vm.showGallery(!selected));
  vm.revealBlockSettings = jest.fn();
  const host = document.createElement('div');
  host.innerHTML =
    '<div data-bind="withProperties: { templateMode: \'wysiwyg\' }">' +
    '<div data-bind="with: block"><div class="canvas" data-bind="lpSyntheticBlock: builderHtml"></div></div></div>';
  document.body.appendChild(host);
  vm.block = block;
  ko.applyBindings(vm, host);
  return { ...opened, canvas: host.querySelector('.canvas') };
}

const sources = (block) =>
  elementsOfState(parseState(block.builderState()))
    .filter(({ type }) => type === 'image')
    .map(({ src }) => src);

it('takes a drop, in one step and without being rendered again', () => {
  const { vm, block, canvas } = showClosed(
    composition([[text('t', 'Un'), image('i', A)]])
  );
  const host = canvas.querySelector('.lp-canvas-image');

  images[0]._src({ name: 'photo.png', url: 'photo.png' });

  expect(sources(block)).toEqual([`${IMAGES}photo.png`]);
  expect(block.builderHtml()).toBe(generate(parseState(block.builderState())));
  expect(block.builderHtml()).not.toMatch(/data-|lp-/);
  expect(images[0]._src()).toBe(`${IMAGES}photo.png`);
  expect(canvas.querySelector('.lp-canvas-image')).toBe(host);
  expect(vm.undoCount()).toBe(1);
  expect(vm.selectBlock).not.toHaveBeenCalled();

  vm.undo.execute();
  expect(sources(block)).toEqual([A]);
  expect(images[images.length - 1]._src()).toBe(A);
});

it('shows its blank images, to drop on', () => {
  const { vm, block, canvas } = showClosed(composition([[image('i', '')]]));
  expect(block.builderHtml()).toBe('');
  expect(vm.showsOpenComposition(block)).toBe(true);
  const host = canvas.querySelector('.lp-canvas-image');
  images[0]._src(A);
  expect(sources(block)).toEqual([A]);
  expect(vm.showsOpenComposition(block)).toBe(true);
  expect(canvas.querySelector('.lp-canvas-image')).toBe(host);
});

it('selects the block when it is clicked, opening the gallery if asked', () => {
  const { vm, block, canvas } = showClosed(composition([[image('i', A)]]));
  const click = (selector) =>
    canvas
      .querySelector(selector)
      .dispatchEvent(new window.MouseEvent('click', { bubbles: true }));

  click('.delete');
  click('.upload');
  expect(vm.selectBlock).not.toHaveBeenCalled();

  click('.picture');
  expect(vm.selectBlock).toHaveBeenCalledWith(block);
  expect(vm.revealBlockSettings).toHaveBeenCalledTimes(1);
  expect(vm.showGallery()).toBe(false);

  click('.gallery');
  expect(vm.showGallery()).toBe(true);
});

it('gives way to the panel once the block is open', async () => {
  const { panel, block, canvas } = showClosed(composition([[image('i', A)]]));
  const closed = canvas.querySelector('.lp-canvas-image');
  panel.openBlock(block);
  await panel.$nextTick();
  expect(images.length).toBeGreaterThan(1);
  expect(canvas.querySelector('.lp-canvas-image')).not.toBe(closed);
  expect(images[images.length - 1]._item).toBe('composition:i');
});

it.each([
  ['an older generator wrote the block', { html: '<p>older</p>' }],
  ['the user may not compose', { may: false }],
])('leaves the block as it is when %s', (_, options) => {
  const { canvas } = showClosed(composition([[image('i', A)]]), options);
  expect(images).toEqual([]);
  expect(canvas.querySelector('.lp-canvas-image')).toBeNull();
});

it('leaves alone a block without an image', () => {
  const { vm, block } = showClosed(composition([[text('t', 'Un')]]));
  expect(vm.showsOpenComposition(block)).toBe(false);
});
