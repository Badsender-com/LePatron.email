/**
 * @jest-environment jsdom
 */

'use strict';

// The list of the AI panel (ADR 0020, boards a1, a2): each action says what
// it is on, the finest selection's first and set forth.

const ko = require('knockout');
const Vue = require('vue/dist/vue.common');
const {
  AiPanel,
} = require('../../../packages/editor/src/js/vue/components/ai-panel/ai-panel.js');

Vue.config.productionTip = false;
Vue.config.devtools = false;

const COVER = { kind: 'block', blockId: 'b1', blockType: 'coverBlock' };
const TITLE = { ...COVER, kind: 'blockField', field: 'titleText' };
const CORRECT = [{ id: 'correct-text', canApply: true }];

function mount(
  target,
  targetActions = [],
  {
    blockTarget = null,
    blockActions = [],
    names = {},
    actions = [
      { id: 'generate-subject', canApply: true },
      { id: 'correct-text', canApply: true },
    ],
  } = {}
) {
  const panel = {
    target: ko.observable(target),
    actions: ko.observable(actions),
    targetActions: ko.observable(targetActions),
    blockTarget: ko.observable(blockTarget),
    blockActions: ko.observable(blockActions),
    targetNames: ko.observable(names),
    session: ko.observable(null),
    sessionAction: ko.observable(null),
    selectionChanged: ko.observable(null),
    openAction: jest.fn(),
  };
  const el = document.createElement('div');
  document.body.appendChild(el);
  // A count is said with its words.
  const vm = {
    t: (key, params) =>
      params && params.count !== undefined ? `${key}(${params.count})` : key,
  };
  const root = new Vue({
    components: { AiPanel },
    data: () => ({ vm, panel }),
    template: '<ai-panel :vm="vm" :panel="panel"></ai-panel>',
  }).$mount(el).$el;
  root.panel = panel;
  return root;
}

// Each list and the heading that labels it.
const sections = (root) =>
  [...root.querySelectorAll('ul.ai-panel__actions')].map((list) =>
    document
      .getElementById(list.getAttribute('aria-labelledby'))
      .textContent.replace(/\s+/g, ' ')
      .trim()
  );

// The path to the selection, and a level of it picked.
const path = (root) =>
  [...root.querySelectorAll('.target-path__name')].map((n) => n.textContent);

const pick = async (root, level) => {
  // The first render settles before a click, as it has when a user clicks.
  await Vue.nextTick();
  root.querySelector(`.target-path input[value="${level}"]`).click();
  await Vue.nextTick();
};

const names = (root) =>
  [...root.querySelectorAll('.ai-panel__action-name')].map(
    (n) => n.textContent
  );

afterEach(() => {
  document.body.innerHTML = '';
});

describe('the list of the AI panel', () => {
  it('invites to select, and names the whole email’s actions (board a1)', () => {
    const root = mount({ kind: 'email' });
    expect(names(root)).toHaveLength(2);
    expect(path(root)).toEqual(['ai-panel-whole-email']);
    expect(
      root.querySelector('.target-path__placeholder').textContent
    ).toContain('ai-panel-select-invite');
    expect(names(root)).toEqual([
      'ai-panel-action-subject',
      'ai-panel-correct-email',
    ]);
    expect(root.querySelector('.ai-panel__note')).not.toBeNull();
  });

  it('names an action on its target, the finest first and set forth (board a2)', () => {
    const root = mount(TITLE, CORRECT, {
      blockTarget: COVER,
      blockActions: CORRECT,
      names: { field: 'title', block: 'Cover · bloc 2', textFields: 4 },
    });
    expect(root.querySelector('.target-path__placeholder')).toBeNull();
    expect(names(root)[0]).toBe('ai-panel-correct-field');
    expect(
      root.querySelector('.ai-panel__action--first .ai-panel__action-desc')
        .textContent
    ).toBe('ai-panel-correct-field-desc');
  });

  it('draws the path to a selected field, and lists the actions of the level picked', async () => {
    const root = mount(TITLE, CORRECT, {
      blockTarget: COVER,
      blockActions: CORRECT,
      names: { field: 'title', block: 'Cover · bloc 2', textFields: 4 },
    });
    expect(path(root)).toEqual([
      'ai-panel-whole-email',
      'Cover · bloc 2',
      'ai-panel-field-title',
    ]);
    expect(sections(root)).toEqual([
      'ai-panel-selected-field · ai-panel-field-title · Cover · bloc 2',
    ]);
    expect(names(root)).toEqual(['ai-panel-correct-field']);

    await pick(root, 'block');
    expect(sections(root)).toEqual([
      'ai-panel-selected-block · Cover · bloc 2',
    ]);
    // The block's action says how many text fields it corrects.
    expect(root.querySelector('.ai-panel__action-desc').textContent).toBe(
      'ai-panel-correct-block-desc-count(4)'
    );

    await pick(root, 'email');
    expect(names(root)).toEqual([
      'ai-panel-action-subject',
      'ai-panel-correct-email',
    ]);
  });

  it('opens the block’s action on the block of the field', async () => {
    const root = mount(TITLE, CORRECT, {
      blockTarget: COVER,
      blockActions: CORRECT,
      names: { field: 'title', block: 'Cover · bloc 2', textFields: 4 },
    });
    await pick(root, 'block');
    root.querySelector('.ai-panel__action').click();
    expect(root.panel.openAction).toHaveBeenCalledWith('correct-text', COVER);
  });

  it('says a block with no action of its own has none', async () => {
    const root = mount(TITLE, CORRECT, {
      blockTarget: COVER,
      names: { field: 'title', block: 'Cover · bloc 2' },
    });
    await pick(root, 'block');
    expect(root.querySelector('.ai-panel__hint').textContent).toBe(
      'ai-panel-no-action-yet'
    );
  });

  it('goes back to the finest level when the selection changes', async () => {
    const root = mount(TITLE, CORRECT, { blockTarget: COVER });
    await pick(root, 'email');
    root.panel.target({ ...TITLE, field: 'longText' });
    await Vue.nextTick();
    expect(root.querySelector('.target-path input:checked').value).toBe(
      'field'
    );
  });

  it('draws a selected block one step under the whole email', () => {
    const root = mount(COVER, CORRECT, {
      names: { field: null, block: 'Cover · bloc 2', textFields: 1 },
    });
    expect(path(root)).toEqual(['ai-panel-whole-email', 'Cover · bloc 2']);
    expect(names(root)).toEqual(['ai-panel-correct-block']);
    expect(root.querySelector('.ai-panel__action-desc').textContent).toBe(
      'ai-panel-correct-block-desc-count-one(1)'
    );
  });

  it('draws the subject or the preheader as a field in no block', () => {
    const root = mount({ kind: 'preheader' }, [
      { id: 'generate-preheader', canApply: true },
    ]);
    expect(path(root)).toEqual([
      'ai-panel-whole-email',
      'ai-panel-target-preheader',
    ]);
    expect(sections(root)).toEqual(['ai-panel-selected-field']);
  });

  it('names each action by its words, and describes it apart', () => {
    const root = mount(TITLE, CORRECT, {
      blockTarget: COVER,
      names: { field: 'title', block: 'Cover · bloc 2', textFields: 4 },
    });
    const button = root.querySelector('.ai-panel__action');
    const name = document.getElementById(
      button.getAttribute('aria-labelledby')
    );
    expect(name.classList).toContain('ai-panel__action-name');
    expect(button.contains(name)).toBe(true);
    const description = document.getElementById(
      button.getAttribute('aria-describedby')
    );
    expect(description.classList).toContain('ai-panel__action-desc');
  });

  it('says what an analysis does: it writes nothing, so it is never copy-only', () => {
    // An analysis describes no canApply: nothing of it goes into the email.
    const root = mount({ kind: 'email' }, [], {
      actions: [{ id: 'simulate-mailbox-summary' }],
    });
    const desc = root.querySelector('.ai-panel__action-desc');
    expect(desc.textContent).toBe('ai-panel-mailbox-summary-desc');
  });

  it('lists an analysis of the email at its level only, not at the block’s', async () => {
    const root = mount(COVER, CORRECT, {
      names: { block: 'Cover · bloc 2', textFields: 1 },
      actions: [{ id: 'simulate-mailbox-summary' }],
    });
    expect(names(root)).not.toContain('ai-panel-action-mailbox-summary');
    await pick(root, 'email');
    expect(names(root)).toEqual(['ai-panel-action-mailbox-summary']);
  });
});
