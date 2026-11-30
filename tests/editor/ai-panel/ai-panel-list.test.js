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
  { blockTarget = null, blockActions = [], names = {} } = {}
) {
  const panel = {
    target: ko.observable(target),
    actions: ko.observable([
      { id: 'generate-subject', canApply: true },
      { id: 'correct-text', canApply: true },
    ]),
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
    expect(root.querySelector('.ai-panel__invite').textContent).toContain(
      'ai-panel-select-invite'
    );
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
    expect(root.querySelector('.ai-panel__invite')).toBeNull();
    expect(names(root)[0]).toBe('ai-panel-correct-field');
    expect(
      root.querySelector('.ai-panel__action--first .ai-panel__action-desc')
        .textContent
    ).toBe('ai-panel-correct-field-desc');
  });

  // Decided on #1465: the field's actions, then its block's, then the email's.
  it('lists a selected field’s actions, then its block’s, each section naming them', () => {
    const root = mount(TITLE, CORRECT, {
      blockTarget: COVER,
      blockActions: CORRECT,
      names: { field: 'title', block: 'Cover · bloc 2', textFields: 4 },
    });
    expect(sections(root)).toEqual([
      'ai-panel-selected-field · ai-panel-field-title · Cover · bloc 2',
      'ai-panel-selected-block · Cover · bloc 2',
      'ai-panel-whole-email',
    ]);
    expect(names(root).slice(0, 2)).toEqual([
      'ai-panel-correct-field',
      'ai-panel-correct-block',
    ]);
    // The block's action says how many text fields it corrects.
    expect(root.querySelectorAll('.ai-panel__action-desc')[1].textContent).toBe(
      'ai-panel-correct-block-desc-count(4)'
    );
  });

  it('opens the block’s action on the block of the field', () => {
    const root = mount(TITLE, CORRECT, {
      blockTarget: COVER,
      blockActions: CORRECT,
      names: { field: 'title', block: 'Cover · bloc 2', textFields: 4 },
    });
    root.querySelectorAll('.ai-panel__action')[1].click();
    expect(root.panel.openAction).toHaveBeenCalledWith('correct-text', COVER);
  });

  it('lists a selected block’s actions in one section, as before', () => {
    const root = mount(COVER, CORRECT, {
      names: { field: null, block: 'Cover · bloc 2', textFields: 1 },
    });
    expect(sections(root)).toEqual([
      'ai-panel-selected-block · Cover · bloc 2',
      'ai-panel-whole-email',
    ]);
    expect(names(root)[0]).toBe('ai-panel-correct-block');
    expect(root.querySelector('.ai-panel__action-desc').textContent).toBe(
      'ai-panel-correct-block-desc-count-one(1)'
    );
  });

  it('lists the subject or the preheader as a field in no block', () => {
    const root = mount({ kind: 'preheader' }, [
      { id: 'generate-preheader', canApply: true },
    ]);
    expect(sections(root)).toEqual([
      'ai-panel-selected-field',
      'ai-panel-whole-email',
    ]);
  });

  it('names each action by its words, and describes it apart', () => {
    const root = mount(TITLE, CORRECT, {
      blockTarget: COVER,
      blockActions: CORRECT,
      names: { field: 'title', block: 'Cover · bloc 2', textFields: 4 },
    });
    [...root.querySelectorAll('.ai-panel__action')].forEach((button) => {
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
    const ids = [...root.querySelectorAll('[id]')].map((node) => node.id);
    expect(new Set(ids).size).toBe(ids.length);
  });
});
