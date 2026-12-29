/**
 * @jest-environment jsdom
 */

'use strict';

// Dragging an element in the email itself, while « Structure » shows
// (ADR 0041): from the panel, to add it, or from one place of the block to
// another.

jest.mock(
  'knockoutjs-reactor',
  () => {
    require('ko-reactor/dist/ko-reactor.min.js');
    return {};
  },
  { virtual: true }
);

const CONTENT = 1;
const STRUCTURE = 3;
const HEIGHT = 40;
const WIDTH = 300;

// Turned on by #1916 (drag elements in the email)
describe.skip('dragging an element in the email', () => {
  let ko;
  let helpers;
  let parseState;
  let paletteLabel;
  let dropLineId;

  beforeAll(() => {
    ko = require('knockout');
    window.DOMPurify = require('dompurify')(window);
    require('../../../packages/editor/src/js/bindings/synthetic-block.js');
    require('../../../packages/editor/src/js/bindings/blocks.js');
    // Required here: the panel does not exist until #1911 ships it.
    helpers = require('./composition-helpers.js');
    ({
      parseState,
    } = require('../../../packages/shared/block-builder/state.js'));
    const {
      PALETTE,
    } = require('../../../packages/editor/src/js/vue/components/block-builder-modal/element-list.js');
    paletteLabel = (type) =>
      PALETTE.find((entry) => entry.type === type).labelKey;
    dropLineId = require('../../../packages/editor/src/js/vue/components/block-builder-modal/preview-surface.js')
      .DROP_LINE_ID;
  });

  afterEach(() => helpers.closePanels());

  // What the block stores: the ids of each column, a new element by its type.
  const stored = (block) =>
    parseState(block.builderState()).rows.map((row) =>
      row.columns.map((column) =>
        column.elements.map(({ id, type }) => (id.length === 1 ? id : type))
      )
    );

  // jsdom lays nothing out: columns side by side, elements one under another.
  const layOut = (canvas) => {
    const boxOf = (node, left, top, height) => {
      node.getBoundingClientRect = () => ({
        left,
        top,
        width: WIDTH,
        height,
        right: left + WIDTH,
        bottom: top + height,
      });
    };
    canvas.querySelectorAll('[data-lp-row]').forEach((column, index) => {
      const left = index * WIDTH;
      boxOf(column, left, 0, 4 * HEIGHT);
      if (column.closest('td'))
        boxOf(column.closest('td'), left, 0, 4 * HEIGHT);
      column
        .querySelectorAll('[data-lp-el]')
        .forEach((element, place) =>
          boxOf(element, left, place * HEIGHT, HEIGHT)
        );
    });
  };

  const open = async (columns, tool = STRUCTURE) => {
    const opened = helpers.openPanel(helpers.composition(columns));
    const { vm, panel, block } = opened;
    vm.metadata = { imagesUrl: { images: '' } };
    vm.selectedTool(tool);
    await panel.$nextTick();
    const host = document.createElement('div');
    host.innerHTML =
      '<div data-bind="withProperties: { templateMode: \'wysiwyg\' }">' +
      '<div data-bind="with: block"><div class="canvas" data-bind="lpSyntheticBlock: builderHtml"></div></div></div>';
    document.body.appendChild(host);
    vm.block = block;
    ko.applyBindings(vm, host);
    await panel.$nextTick();
    const canvas = host.querySelector('.canvas');
    layOut(canvas);
    const tile = (type) =>
      Array.from(panel.$el.querySelectorAll('.lp-comp__tile')).find((each) =>
        each.textContent.includes(paletteLabel(type))
      );
    const element = (id) => canvas.querySelector(`[data-lp-el="${id}"]`);
    return { ...opened, canvas, tile, element };
  };

  const fire = (name, node, { x = 0, y = 0 } = {}) => {
    const event = new window.MouseEvent(name, {
      bubbles: true,
      cancelable: true,
      clientX: x,
      clientY: y,
    });
    event.dataTransfer = { clearData() {}, setData() {}, setDragImage() {} };
    node.dispatchEvent(event);
  };

  const drop = async ({ panel, canvas }, source, point) => {
    fire('dragstart', source);
    fire('dragover', canvas.firstElementChild, point);
    fire('drop', canvas.firstElementChild, point);
    fire('dragend', source);
    await panel.$nextTick();
  };

  const two = () => [[helpers.text('a', 'Un'), helpers.text('b', 'Deux')]];

  it('adds an element of the panel where it is dropped, in one step', async () => {
    const opened = await open(two());
    await drop(opened, opened.tile('button'), { x: 10, y: HEIGHT + 5 });
    expect(stored(opened.block)).toEqual([[['a', 'button', 'b']]]);
    expect(opened.vm.undoCount()).toBe(1);
  });

  it('moves an element of the block, in one step', async () => {
    const opened = await open(two());
    await drop(opened, opened.element('a'), { x: 10, y: 2 * HEIGHT - 5 });
    expect(stored(opened.block)).toEqual([[['b', 'a']]]);
    expect(opened.vm.undoCount()).toBe(1);
  });

  it('moves an element into an empty column', async () => {
    const opened = await open([...two(), []]);
    await drop(opened, opened.element('a'), { x: WIDTH + 10, y: 5 });
    expect(stored(opened.block)).toEqual([[['b'], ['a']]]);
  });

  it('shows where the element will land, until it does', async () => {
    const { canvas, element } = await open(two());
    fire('dragstart', element('a'));
    fire('dragover', canvas.firstElementChild, { x: 10, y: 2 * HEIGHT - 5 });
    expect(document.getElementById(dropLineId)).not.toBeNull();
    fire('dragend', element('a'));
    expect(document.getElementById(dropLineId)).toBeNull();
  });

  it('changes nothing when let go elsewhere', async () => {
    const { vm, panel, block, canvas, element } = await open(two());
    fire('dragstart', element('a'));
    fire('dragover', canvas.firstElementChild, { x: 10, y: 2 * HEIGHT - 5 });
    fire('dragend', element('a'));
    await panel.$nextTick();
    expect(stored(block)).toEqual([[['a', 'b']]]);
    expect(vm.undoCount()).toBe(0);
  });

  it('moves no element outside « Structure »', async () => {
    const opened = await open(two(), CONTENT);
    await drop(opened, opened.element('a'), { x: 10, y: 2 * HEIGHT - 5 });
    expect(stored(opened.block)).toEqual([[['a', 'b']]]);
  });
});
