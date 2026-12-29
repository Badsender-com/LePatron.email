/**
 * @jest-environment jsdom
 */

'use strict';

// The composed block in the canvas: what is shown of it, and where a click
// leads.

jest.mock(
  'knockoutjs-reactor',
  () => {
    require('ko-reactor/dist/ko-reactor.min.js');
    return {};
  },
  { virtual: true }
);

const createDOMPurify = require('dompurify');
const {
  openPanel,
  closePanels,
  composition,
  text,
  button,
} = require('./composition-helpers.js');
const {
  neutralizeHtmlForPreview,
} = require('../../../packages/editor/src/js/ext/synthetic-blocks/neutralize-html.js');

const purifier = createDOMPurify(window);
const shown = (vm, block) => {
  const host = document.createElement('div');
  host.innerHTML = neutralizeHtmlForPreview(
    vm.compositionMarkup(block, block.builderHtml()),
    purifier,
    { composition: true }
  );
  document.body.appendChild(host);
  return host;
};
const settled = (panel) => panel.$nextTick();

afterEach(closePanels);

describe('what the canvas shows', () => {
  it('marks the elements for whoever may compose, open or not', async () => {
    const { vm, panel, block } = openPanel(composition([[text('a', 'Un')]]));
    await settled(panel);
    expect(shown(vm, block).querySelector('[data-lp-el="a"]')).not.toBeNull();
    panel.openBlock(null);
    expect(shown(vm, block).querySelector('[data-lp-el="a"]')).not.toBeNull();
  });

  it('shows the stored markup to whoever may not', () => {
    const { vm, panel, block } = openPanel(composition([[text('a', 'Un')]]), {
      may: false,
    });
    expect(vm.compositionMarkup(block, block.builderHtml())).toBe(
      block.builderHtml()
    );
    expect(panel.$el.textContent).toBe('');
  });

  it('shows a blank element while the block is open, and never stores it', async () => {
    const { vm, panel, block } = openPanel(composition([[button('b', '')]]));
    await settled(panel);
    expect(shown(vm, block).querySelector('[data-lp-type="button"]')).not.toBe(
      null
    );
    expect(block.builderHtml()).toBe('');
  });

  it('keeps no mark in a pasted markup, nor a binding in a composed one', () => {
    const html = '<p data-lp-el="a" data-bind="text: 1">x</p>';
    expect(neutralizeHtmlForPreview(html, purifier)).toBe('<p>x</p>');
    expect(
      neutralizeHtmlForPreview(html, purifier, { composition: true })
    ).toBe('<p data-lp-el="a">x</p>');
  });
});

describe('a click on the block', () => {
  const click = (vm, block, node) =>
    vm.revealComposition(block, { target: node });

  it('opens the content on arrival, then keeps the open tab', async () => {
    const { vm, panel, block } = openPanel(
      composition([[text('a', 'Un'), text('b', 'Deux')]])
    );
    vm.selectInComposition = panel.selectTarget;
    vm.selectedTool(0);
    await settled(panel);
    const host = shown(vm, block);
    click(vm, block, host.querySelector('[data-lp-el="a"] td'));
    expect(vm.selectedTool()).toBe(1);
    expect(panel.selectedElementId).toBe('a');
    vm.selectedTool(2);
    click(vm, block, host.querySelector('[data-lp-el="b"] td'));
    expect(vm.selectedTool()).toBe(2);
    expect(panel.selectedElementId).toBe('b');
  });

  it('opens the structure of a block that holds nothing yet', () => {
    const { vm, block } = openPanel(null);
    vm.selectedTool(0);
    click(vm, block, document.body);
    expect(vm.selectedTool()).toBe(3);
  });

  it('chooses the column clicked beside its elements', async () => {
    const { vm, panel, block } = openPanel(
      composition([[text('a', 'Un')], []])
    );
    vm.selectInComposition = panel.selectTarget;
    await settled(panel);
    const columns = shown(vm, block).querySelectorAll('.lp-bb-col');
    click(vm, block, columns[1]);
    expect(panel.selection).toMatchObject({ kind: 'row', column: 1 });
  });

  it('leaves « Structure » with the block', () => {
    const { vm } = openPanel(composition([[text('a', 'Un')]]));
    vm.selectedTool(3);
    expect(vm.showsStructure()).toBe(true);
    vm.selectedBlock(null);
    expect(vm.selectedTool()).toBe(1);
    expect(vm.showsStructure()).toBe(false);
  });
});

describe('what is selected, outlined in the email', () => {
  const open = () =>
    openPanel(
      composition([[text('a', 'Un')]], [[text('b', 'Deux')], [text('c', '')]])
    ).panel;
  const marks = (panel) => panel.markSheet.textContent;

  it('outlines a row chosen as a whole, not by its first column', async () => {
    const panel = open();
    panel.selectRow('row-test-2');
    await settled(panel);
    expect(marks(panel)).toContain('table:has(');
    expect(marks(panel)).toContain('[data-lp-row="row-test-2"]');
    expect(marks(panel)).not.toContain('data-lp-col');
  });

  it('outlines a column or an element alone', async () => {
    const panel = open();
    panel.selectColumn('row-test-2', 0);
    await settled(panel);
    expect(marks(panel)).toContain('[data-lp-col="0"]');
    panel.selectElement('b');
    await settled(panel);
    expect(marks(panel)).toContain('[data-lp-el="b"]');
  });
});
