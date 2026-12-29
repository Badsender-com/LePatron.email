/**
 * @jest-environment jsdom
 */

'use strict';

// Composing a block from the left bar: every change goes to the email at once,
// as one undo step, and an undo comes back to the panel.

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
const {
  generate,
} = require('../../../packages/shared/block-builder/generate.js');
const {
  parseState,
} = require('../../../packages/shared/block-builder/state.js');
const {
  elementsOfState,
} = require('../../../packages/shared/block-builder/composition.js');

const stored = (block) => parseState(block.builderState());
const ids = (block) => elementsOfState(stored(block)).map(({ id }) => id);
const settled = async (panel) => {
  await panel.$nextTick();
  await panel.$nextTick();
};

afterEach(closePanels);

describe('what the panel writes', () => {
  it('writes nothing by opening a block', async () => {
    const { vm, panel, block } = openPanel(composition([[text('a', 'Un')]]));
    const before = block.builderState();
    await settled(panel);
    expect(block.builderState()).toBe(before);
    expect(vm.undoCount()).toBe(0);
  });

  it('writes the markup and the state together, in one step', async () => {
    const { vm, panel, block } = openPanel(composition([[text('a', 'Un')]]));
    panel.applySetting(panel.locateElement('a').column.elements[0], {
      key: 'align',
      value: 'right',
    });
    await settled(panel);
    expect(stored(block).rows[0].columns[0].elements[0].align).toBe('right');
    expect(block.builderHtml()).toBe(generate(stored(block)));
    expect(block.builderHtml()).not.toContain('data-lp-');
    expect(vm.undoCount()).toBe(1);
  });

  it('makes a run of typing one step, and each press one', async () => {
    const { vm, panel } = openPanel(composition([[button('b', '')]]));
    const set = async (key, value) => {
      panel.applySetting(panel.state.rows[0].columns[0].elements[0], {
        key,
        value,
      });
      await settled(panel);
    };
    await set('label', 'V');
    await set('label', 'Vo');
    await set('label', 'Voir');
    expect(vm.undoCount()).toBe(1);
    await set('href', 'h');
    expect(vm.undoCount()).toBe(2);
    await set('align', 'left');
    await set('align', 'right');
    expect(vm.undoCount()).toBe(4);
  });

  it('ends a run of typing when the field is left', async () => {
    const { vm, panel } = openPanel(composition([[button('b', '')]]));
    const type = async (value) => {
      panel.applySetting(panel.state.rows[0].columns[0].elements[0], {
        key: 'label',
        value,
      });
      await settled(panel);
    };
    await type('Un');
    panel.$el.dispatchEvent(new window.Event('focusout'));
    await type('Deux');
    expect(vm.undoCount()).toBe(2);
  });

  it('comes back to the panel on undo and redo, the selection kept', async () => {
    const { vm, panel, block } = openPanel(
      composition([[text('a', 'Un'), text('b', 'Deux')]])
    );
    panel.selectElement('b');
    panel.moveElement('b', {
      rowId: panel.state.rows[0].id,
      columnIndex: 0,
      index: 0,
    });
    await settled(panel);
    expect(ids(block)).toEqual(['b', 'a']);
    vm.undo.execute();
    await settled(panel);
    expect(elementsOfState(panel.state).map(({ id }) => id)).toEqual([
      'a',
      'b',
    ]);
    expect(panel.selectedElementId).toBe('b');
    vm.redo.execute();
    await settled(panel);
    expect(ids(block)).toEqual(['b', 'a']);
  });

  it('refuses a composition too large to be saved, and says so', async () => {
    const { panel, block } = openPanel(composition([[text('a', 'Un')]]));
    const before = block.builderHtml();
    panel.applySetting(panel.state.rows[0].columns[0].elements[0], {
      key: 'content',
      value: 'x'.repeat(100001),
    });
    await settled(panel);
    expect(block.builderHtml()).toBe(before);
    expect(panel.$el.querySelector('[role="alert"]').textContent).toBe(
      'block-builder-too-large'
    );
  });

  it('warns before rebuilding a markup the generator no longer writes', async () => {
    const { vm, panel, block } = openPanel(composition([[text('a', 'Un')]]), {
      html: '<p>older</p>',
    });
    await settled(panel);
    expect(panel.$el.textContent).toContain('composition-rebuilds-markup');
    expect(vm.compositionMarkup(block, block.builderHtml())).toBe(
      '<p>older</p>'
    );
    panel.setBlock('paddingTop', 8);
    await settled(panel);
    expect(block.builderHtml()).toBe(generate(stored(block)));
    expect(panel.$el.textContent).not.toContain('composition-rebuilds-markup');
  });
});

describe('the structure', () => {
  it('moves an element past the ends of its column, into the next one', () => {
    const { panel } = openPanel(
      composition(
        [[text('a', 'Un')]],
        [[text('b', 'Deux')], [text('c', 'Trois')]]
      )
    );
    const places = () =>
      panel.state.rows.map((row) =>
        row.columns.map((column) => column.elements.map(({ id }) => id))
      );
    expect(panel.canMoveElement('a', -1)).toBe(false);
    panel.moveElementBeside('a', 1);
    expect(places()).toEqual([[[]], [['a', 'b'], ['c']]]);
    panel.moveElementBeside('a', 1);
    expect(places()).toEqual([[[]], [['b', 'a'], ['c']]]);
    panel.moveElementBeside('a', 1);
    expect(places()).toEqual([[[]], [['b'], ['a', 'c']]]);
    panel.moveElementBeside('a', -1);
    expect(places()).toEqual([[[]], [['b', 'a'], ['c']]]);
    expect(panel.canMoveElement('c', 1)).toBe(false);
  });

  it('duplicates an element with an id of its own, and selects the copy', () => {
    const { panel } = openPanel(composition([[text('a', 'Un')]]));
    panel.duplicateElement('a');
    const [source, copy] = elementsOfState(panel.state);
    expect(copy.content).toBe('Un');
    expect(copy.id).not.toBe(source.id);
    expect(panel.selectedElementId).toBe(copy.id);
  });

  it('adds at the end of the block when nothing is selected', () => {
    const { panel } = openPanel(
      composition([[text('a', 'Un')]], [[text('b', 'Deux')]])
    );
    panel.addFromPalette('divider');
    expect(
      panel.state.rows[1].columns[0].elements.map(({ type }) => type)
    ).toEqual(['text', 'divider']);
  });

  it('shows the shape of the row an element sits in', async () => {
    const { vm, panel } = openPanel(
      composition([[text('a', 'Un')], [text('b', 'Deux')]])
    );
    vm.selectedTool(3);
    panel.selectElement('b');
    await settled(panel);
    expect(panel.$el.querySelectorAll('.bb-modal__preset')).toHaveLength(6);
    panel.applyPreset(panel.presets[0]);
    expect(panel.state.rows[0].columns).toHaveLength(1);
    expect(panel.selectedElementId).toBe('b');
  });
});

describe('the tabs', () => {
  it('shows what the elements say in « Contenu », how they look in « Styles »', async () => {
    const { vm, panel } = openPanel(composition([[button('b', 'Voir')]]));
    const fields = () =>
      Array.from(panel.$el.querySelectorAll('.bb-settings__field')).map(
        (node) => node.className.split('--')[1]
      );
    await settled(panel);
    expect(fields()).toEqual(['label', 'href']);
    vm.selectedTool(2);
    panel.selectElement('b');
    await settled(panel);
    expect(fields()).toEqual([
      'backgroundColor',
      'color',
      'borderRadius',
      'align',
    ]);
  });

  it('sets the background and the spacing of the block', async () => {
    const { panel, block } = openPanel(composition([[text('a', 'Un')]]));
    panel.setBlock('backgroundColor', '#ff0000');
    panel.setBlock('paddingTop', 24);
    await settled(panel);
    expect(stored(block).block).toEqual({
      backgroundColor: '#ff0000',
      paddingTop: 24,
      paddingBottom: 0,
    });
    panel.clearBlockBackground();
    await settled(panel);
    expect(stored(block).block.backgroundColor).toBe('transparent');
  });
});
