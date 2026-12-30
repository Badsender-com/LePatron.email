/**
 * @jest-environment jsdom
 */
'use strict';

/**
 * « Annuler » on an accepted correction, as the user sees it (board a4, ADR
 * 0011): « ✓ Acceptée · Annuler » on each accepted card, the inverse
 * correction written as a new step of the editor's history, and what the
 * card says after it, after the editor's Ctrl+Z, or when the text changed.
 *
 * Seam: the corrections steps over a real corrections session, its editor
 * mocked with an undo history that tells the session after each step, as the
 * editor access does.
 */

const Vue = require('vue/dist/vue.common');
const en = require('../../../public/lang/badsender-en.js');
const fr = require('../../../public/lang/badsender-fr.js');
const {
  AiCorrectionsSteps,
} = require('../../../packages/editor/src/js/vue/components/ai-panel/ai-corrections-steps');
const {
  definitionOf,
} = require('../../../packages/editor/src/js/ext/ai-panel/actions');
const {
  EMAIL,
  fix,
  withBlocks,
  withHistory,
  correctionsSetup,
} = require('../helpers/corrections-session');

Vue.config.productionTip = false;
Vue.config.devtools = false;

const t = (key, params = {}) =>
  Object.entries(params).reduce(
    (text, [name, value]) => text.split(`__${name}__`).join(value),
    en[key] === undefined ? key : en[key]
  );

let editor;
let session;
let steps;
let announced;

const field = (i) => editor.html[`ko_textBlock_${i}:text`];
const card = (correction) =>
  steps.$el
    .querySelector(`#ai-correction-${correction.id}`)
    .closest('.ai-panel__correction');
const undoButton = (correction) =>
  Array.from(card(correction).querySelectorAll('button')).find(
    (b) => b.getAttribute('aria-label') === en['ai-panel-correction-undo']
  );

beforeEach(async () => {
  let api;
  let open;
  ({ api, editor, open } = correctionsSetup());
  withBlocks(editor, [
    'Les soldes commence demain',
    'Profitez de la colection',
    'Inscrivez vous',
  ]);
  withHistory(editor, () => session && session.refresh());
  Object.assign(editor, {
    blockLabel: (blockId) => `Text · ${blockId}`,
    canGoToBlock: () => true,
    goToBlock: () => {},
  });
  api.generate.mockResolvedValue({
    corrections: [
      {
        ...fix('text', 'soldes commence', 'soldes commencent'),
        blockId: 'ko_textBlock_1',
      },
      { ...fix('text', 'colection', 'collection'), blockId: 'ko_textBlock_2' },
      {
        ...fix('text', 'Inscrivez vous', 'Inscrivez-vous'),
        blockId: 'ko_textBlock_3',
      },
    ],
    dropped: 0,
  });
  session = open(EMAIL);
  await session.request();
  // As the panel does, holding the session in its reactive data.
  Vue.observable(session.state);
  announced = [];
  steps = new AiCorrectionsSteps({
    propsData: {
      vm: { t },
      session,
      action: { canApply: true },
      labelsOf: (id) => definitionOf(id).labels,
    },
  });
  steps.$on('announce', (message) => announced.push(message));
  steps.$mount();
  document.body.appendChild(steps.$el);
  session.state.corrections.forEach((c) => steps.accept(c));
  await Vue.nextTick();
  // Everything answered: the cards again, from the summary (board a5).
  steps.onFooter('review');
  await Vue.nextTick();
});

afterEach(() => {
  steps.$destroy();
  steps = null;
  session = null;
  document.body.innerHTML = '';
});

describe('ai panel: « Annuler » on an accepted correction', () => {
  it('shows « Accepted · Undo » on each accepted card, a button named after its correction', () => {
    expect(fr['ai-panel-correction-undo']).toBe('Annuler');
    session.state.corrections.forEach((correction) => {
      const button = undoButton(correction);
      expect(button.getAttribute('type')).toBe('button');
      expect(button.getAttribute('aria-describedby')).toBe(
        `ai-correction-${correction.id}`
      );
      expect(button.tabIndex).toBe(0);
      expect(card(correction).textContent).toContain(
        en['ai-panel-correction-accepted']
      );
    });
  });

  it('undoes the second correction only, says it on its card, and keeps the focus there', async () => {
    const [first, second, third] = session.state.corrections;
    undoButton(second).click();
    await Vue.nextTick();
    await Vue.nextTick();
    expect([field(1), field(2), field(3)]).toEqual([
      'Les soldes commencent demain',
      'Profitez de la colection',
      'Inscrivez-vous',
    ]);
    expect(card(second).textContent).toContain(
      en['ai-panel-correction-undone']
    );
    expect(undoButton(second)).toBeUndefined();
    expect(undoButton(first)).toBeDefined();
    expect(undoButton(third)).toBeDefined();
    expect(card(second).contains(document.activeElement)).toBe(true);
    expect(announced).toContain(en['ai-panel-correction-undone']);
    // Left out of « Tout accepter »: nothing else is open.
    expect(steps.footerButtons.map((b) => b.id)).not.toContain('accept-all');
  });

  it('applies the correction again on the editor’s Ctrl+Z after it, the card accepted again', async () => {
    const [, second] = session.state.corrections;
    undoButton(second).click();
    await Vue.nextTick();
    card(second).dispatchEvent(
      new KeyboardEvent('keydown', { key: 'z', ctrlKey: true, bubbles: true })
    );
    await Vue.nextTick();
    expect(field(2)).toBe('Profitez de la collection');
    expect(second.status).toBe('accepted');
    expect(undoButton(second)).toBeDefined();
  });

  it('writes nothing when the text changed since, and says to fix it by hand', async () => {
    const [, second] = session.state.corrections;
    editor.edit('ko_textBlock_2', 'text', 'Profitez de notre sélection');
    const writes = editor.calls.length;
    undoButton(second).click();
    await Vue.nextTick();
    expect(editor.calls.slice(writes)).toEqual([]);
    expect(field(2)).toBe('Profitez de notre sélection');
    expect(card(second).textContent).toContain(
      en['ai-panel-correction-undo-stale']
    );
    expect(announced).toContain(en['ai-panel-correction-undo-stale']);
    expect(fr['ai-panel-correction-undo-stale']).toBe(
      'Le texte a changé depuis : corrigez-le à la main.'
    );
    expect(document.activeElement).toBe(undoButton(second));
  });
});
