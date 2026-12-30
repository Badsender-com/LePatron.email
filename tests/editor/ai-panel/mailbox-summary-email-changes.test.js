/**
 * @jest-environment jsdom
 */
'use strict';

/**
 * The mailbox summary simulation follows the email (#1885): over the real
 * panel controller, the real editor access and a rendered canvas, so that the
 * notice shows however the email changed.
 */

const ko = require('knockout');
const {
  createAiPanel,
} = require('../../../packages/editor/src/js/ext/ai-panel/ai-panel-controller');
const {
  createEditorAccess,
} = require('../../../packages/editor/src/js/ext/ai-panel/editor-access');
const {
  createEmailMetadataStore,
} = require('../../../packages/editor/src/js/utils/email-metadata-store');

const ACTION = 'simulate-mailbox-summary';
const FORM = { subject: 'Les manteaux', emailTypeId: null, trigger: null };

let viewModel;
let panel;
let isOpen;

// Past the delay the email must stay still for, before it is read again.
const settle = () => new Promise((resolve) => setTimeout(resolve, 400));

beforeEach(async () => {
  document.body.innerHTML = `<div id="main-wysiwyg-area">
    <div id="ko_textBlock_1"><p id="ko_textBlock_1_text" contenteditable="true">Dès 100 € d’achat</p></div>
    <div id="ko_textBlock_2"><p id="ko_textBlock_2_text" contenteditable="true">Jusqu’à dimanche</p></div>
  </div>`;
  const emailMetadataStore = createEmailMetadataStore();
  emailMetadataStore.reset(FORM);
  viewModel = {
    metadata: {
      id: 'm1',
      canUseTextGeneration: true,
      textGenerationSkills: ['qc.simulation-resume'],
    },
    content: ko.observable({}),
    blockDefs: ko.observable([]),
    undoCount: ko.observable(0),
    redoCount: ko.observable(0),
    emailMetadataStore,
  };
  isOpen = ko.observable(true);
  panel = createAiPanel({
    ko,
    editor: createEditorAccess(viewModel),
    api: { generate: jest.fn().mockResolvedValue({ simulations: [] }) },
    isOpen,
    selection: ko.observable(null),
  });
  panel.openAction(ACTION);
  await panel.session().request();
  await settle();
});

afterEach(() => panel.dispose());

const isStale = () => panel.session().state.stale;

it('is current while nothing changed', () => {
  expect(isStale()).toBe(false);
});

it.each([
  [
    'a text',
    () => {
      document.getElementById('ko_textBlock_1_text').firstChild.data =
        'Dès 50 € d’achat';
    },
  ],
  ['a removed block', () => document.getElementById('ko_textBlock_2').remove()],
  [
    'the subject',
    () =>
      viewModel.emailMetadataStore.setCurrent({ ...FORM, subject: 'Autre' }),
  ],
  [
    'an undo whose rendering follows the undo stack',
    () => {
      viewModel.undoCount(1);
      setTimeout(() => document.getElementById('ko_textBlock_2').remove());
    },
  ],
])('says the email changed after %s', async (_label, change) => {
  change();
  await settle();
  expect(isStale()).toBe(true);
});

it('is current again once the change is taken back', async () => {
  const text = document.getElementById('ko_textBlock_1_text').firstChild;
  const before = text.data;
  text.data = 'Autre chose';
  await settle();
  text.data = before;
  await settle();
  expect(isStale()).toBe(false);
});

it('reads the email again when the panel opens, not while it is closed', async () => {
  isOpen(false);
  document.getElementById('ko_textBlock_2').remove();
  await settle();
  expect(isStale()).toBe(false);
  isOpen(true);
  expect(isStale()).toBe(true);
});
