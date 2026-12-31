/**
 * @jest-environment jsdom
 */
'use strict';

/**
 * The rephrasing and the editor's own undo (epic #1926, ADR 0043), on the real
 * undo stack: it counts a step before it has written all of it, which a fake
 * history does not show. And the text of the email changing under the request.
 */

// The bundle aliases this name to ko-reactor, which registers `ko.watch`.
jest.mock(
  'knockoutjs-reactor',
  () => {
    require('ko-reactor/dist/ko-reactor.min.js');
    return {};
  },
  { virtual: true }
);

const ko = require('knockout');
const {
  BLOCK_TARGET,
  FIELD_TARGET,
} = require('../helpers/corrections-session');
const { mountSteps, version, settle } = require('../helpers/rephrasing-steps');
const addUndoStackExtensionMaker = require('../../../packages/editor/src/js/undomanager/undomain.js');
const {
  createEditorAccess,
} = require('../../../packages/editor/src/js/ext/ai-panel/editor-access');

const ID = BLOCK_TARGET.blockId;
const PATHS = ['titleText', 'longText'];

let view;
afterEach(() => view.unmount());

// The two texts of the block in a view-model the real undo stack watches.
function onRealStack(editor) {
  const texts = {};
  PATHS.forEach((path) => {
    texts[path] = ko.observable(editor.html[`${ID}:${path}`]);
    texts[path]._fieldName = path;
  });
  const viewModel = {
    content: ko.observable(texts),
    contentListeners: ko.observable(0),
    t: (key) => key,
    metadata: {},
  };
  addUndoStackExtensionMaker((_label, fn, ...args) => fn(...args))(
    viewModel
  ).init();
  viewModel.setUndoModeOnce();
  const access = createEditorAccess(viewModel);
  const { textFieldsOf } = editor;
  Object.assign(editor, {
    textFieldsOf: (id) =>
      textFieldsOf(id).map((field) =>
        texts[field.path] ? { ...field, html: texts[field.path]() } : field
      ),
    readField: (_id, path) => texts[path](),
    writeField: (_id, path, html) => texts[path](html),
    startMultiple: () => viewModel.setUndoModeMerge(),
    stopMultiple: () => viewModel.setUndoModeOnce(),
    undo: access.undo,
    redo: access.redo,
    onHistory: access.onHistory,
    texts,
  });
}

it('follows the editor’s undo and redo of two texts replaced', async () => {
  view = mountSteps(BLOCK_TARGET, { change: onRealStack });
  view.editor.onHistory(() => view.session.refresh());
  view.api.generate.mockResolvedValue({
    versions: [version({ titleText: 'Demain', longText: 'Nouveau' })],
    dropped: 0,
  });
  await view.pick('input[value=warmer]');
  await view.press('generate');
  const before = PATHS.map((path) => view.editor.texts[path]());
  await view.press('replace');
  const after = PATHS.map((path) => view.editor.texts[path]());
  expect(view.footer()).toEqual(['undo', 'done']);

  view.editor.undo();
  await settle();
  expect(PATHS.map((path) => view.editor.texts[path]())).toEqual(before);
  expect(view.footer()).toEqual(['more', 'replace']);

  view.editor.redo();
  await settle();
  expect(PATHS.map((path) => view.editor.texts[path]())).toEqual(after);
  expect(view.footer()).toEqual(['undo', 'done']);
});

it('reads the text again once the email changed', async () => {
  let changed;
  view = mountSteps(FIELD_TARGET, {
    change(editor) {
      editor.html[`${ID}:titleText`] = '<p></p>';
      editor.onEmailChange = (callback) => {
        changed = callback;
        return () => {};
      };
    },
  });
  expect(view.text()).toContain('ai-rephrase-error-empty');
  view.editor.html[`${ID}:titleText`] = '<p>Écrit depuis</p>';
  changed();
  await settle();
  expect(view.text()).not.toContain('ai-rephrase-error-empty');
  expect(view.text()).toContain('Écrit depuis');
});

it('says a new figure with the box of its text', async () => {
  view = mountSteps(BLOCK_TARGET);
  view.api.generate.mockResolvedValue({
    versions: [version({ titleText: '40 idées' }, { newFigures: ['40'] })],
    dropped: 0,
  });
  await view.pick('input[value=warmer]');
  await view.press('generate');
  const ids = view.one('.ai-panel__tick').getAttribute('aria-describedby');
  const said = ids.split(' ').map((id) => document.getElementById(id));
  expect(said.map((el) => el.textContent).join(' ')).toContain('40');
  expect(said).toHaveLength(2);
});
