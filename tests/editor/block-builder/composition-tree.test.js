/**
 * @jest-environment jsdom
 */

'use strict';

// The rows of « Structure », folded and unfolded.

jest.mock(
  'knockoutjs-reactor',
  () => {
    require('ko-reactor/dist/ko-reactor.min.js');
    return {};
  },
  { virtual: true }
);

const {
  openPanel,
  closePanels,
  composition,
  text,
  button,
} = require('./composition-helpers.js');

const STRUCTURE = 3;

const openTree = async () => {
  const opened = openPanel(
    composition([[text('a', 'Un')]], [[text('b', 'Deux')], [button('c', 'OK')]])
  );
  opened.vm.selectedTool(STRUCTURE);
  await opened.panel.$nextTick();
  return opened;
};
const rowsOf = (panel) => panel.$el.querySelectorAll('.lp-comp__row');
const namesIn = (row) => row.querySelectorAll('.lp-comp__item').length;
const fold = async (panel, index) => {
  rowsOf(panel)[index].querySelector('.lp-comp__fold').click();
  await panel.$nextTick();
};

afterEach(closePanels);

describe('the rows of the tree', () => {
  it('show what they hold at first', async () => {
    const { panel } = await openTree();
    expect(Array.from(rowsOf(panel), namesIn)).toEqual([1, 2]);
  });

  it('fold to one line that says what they hold', async () => {
    const { vm, panel } = await openTree();
    await fold(panel, 1);
    const [, row] = rowsOf(panel);
    expect(namesIn(row)).toBe(0);
    expect(row.querySelector('.lp-comp__row-holds').textContent).toBe(
      ['text', 'button'].map((type) => panel.elementName({ type })).join(', ')
    );
    expect(
      row.querySelector('.lp-comp__fold').getAttribute('aria-expanded')
    ).toBe('false');
    // How it is looked at is no change to the email.
    expect(vm.undoCount()).toBe(0);
    await fold(panel, 1);
    expect(namesIn(rowsOf(panel)[1])).toBe(2);
  });

  it('take the selection of an element they are folded over', async () => {
    const { panel } = await openTree();
    panel.selectElement('c');
    await panel.$nextTick();
    await fold(panel, 1);
    expect(panel.selectedElementId).toBeNull();
    expect(panel.selectedRowId).toBe('row-test-2');
    expect(namesIn(rowsOf(panel)[1])).toBe(0);
  });

  it('unfold on the element clicked in the email', async () => {
    const { panel, block } = await openTree();
    await fold(panel, 1);
    panel.selectTarget(block, { elementId: 'c' });
    await panel.$nextTick();
    await panel.$nextTick();
    expect(namesIn(rowsOf(panel)[1])).toBe(2);
  });

  it('unfold on the column clicked in the email', async () => {
    const { panel, block } = await openTree();
    await fold(panel, 1);
    panel.selectTarget(block, { rowId: 'row-test-2', column: 1 });
    await panel.$nextTick();
    expect(namesIn(rowsOf(panel)[1])).toBe(2);
  });
});

describe('the stack spacing', () => {
  it('is under « Styles » only', async () => {
    const { vm, panel } = await openTree();
    panel.selectElement('b');
    await panel.$nextTick();
    expect(panel.$el.querySelector('.bb-modal__row-layout')).not.toBeNull();
    expect(panel.$el.querySelector('.bb-modal__spacing')).toBeNull();
    vm.selectedTool(2);
    await panel.$nextTick();
    expect(panel.$el.querySelector('[id^="lp-comp-stack-"]')).not.toBeNull();
  });
});

describe('a row selected as a whole', () => {
  const marks = (panel) => panel.markSheet.textContent;

  it('is marked whole in the email, not by its first column', async () => {
    const { panel } = await openTree();
    rowsOf(panel)[1].querySelector('.lp-comp__name').click();
    await panel.$nextTick();
    expect(marks(panel)).toContain('table:has(');
    expect(marks(panel)).toContain('[data-lp-row="row-test-2"]');
    expect(marks(panel)).not.toContain('data-lp-col');
  });

  it('is not a column or an element of it', async () => {
    const { panel } = await openTree();
    panel.selectColumn('row-test-2', 0);
    await panel.$nextTick();
    expect(marks(panel)).toContain('[data-lp-col="0"]');
    panel.selectElement('b');
    await panel.$nextTick();
    expect(marks(panel)).toContain('[data-lp-el="b"]');
  });
});
