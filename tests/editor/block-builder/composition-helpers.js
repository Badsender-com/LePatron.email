'use strict';

// An editor with a composed block open in the panel, on the real undo stack:
// what matters is what the stack does with the panel's writes. Needs the
// `knockoutjs-reactor` mock of its test file, as apply-undo.test.js.

const Vue = require('vue/dist/vue.common');
const ko = require('knockout');
const addUndoStackExtensionMaker = require('../../../packages/editor/src/js/undomanager/undomain.js');
const {
  compositionViewModel,
} = require('../../../packages/editor/src/js/ext/composition-panel/view-model.js');
const {
  CompositionPanel,
} = require('../../../packages/editor/src/js/vue/components/composition-panel/composition-panel.js');
const {
  generate,
  emptyState,
} = require('../../../packages/shared/block-builder/generate.js');
const {
  serialiseState,
} = require('../../../packages/shared/block-builder/state.js');

const passThrough = (_label, fn, ...args) => fn(...args);
const mounted = [];

const text = (id, content) => ({ id, type: 'text', content });
const button = (id, label) => ({ id, type: 'button', label, href: '' });

/** A composition of rows, each an array of columns, each an array of elements. */
function composition(...rows) {
  return {
    ...emptyState(),
    rows: rows.map((columns, index) => ({
      id: `row-test-${index + 1}`,
      columns: columns.map((elements) => ({
        width: 600 / columns.length,
        elements,
      })),
    })),
  };
}

/** @param {Object|null} state the composition stored in the block */
function openPanel(state, { html, may = true } = {}) {
  const field = (name, value) => {
    const observable = ko.observable(value);
    observable._fieldName = name;
    return observable;
  };
  const block = {
    id: field('id', 'ko_blockBuilderBlock_1'),
    type: field('type', 'blockBuilderBlock'),
    builderHtml: field(
      'builderHtml',
      html === undefined ? (state && generate(state)) || '' : html
    ),
    builderState: field('builderState', state ? serialiseState(state) : ''),
  };
  const vm = {
    content: ko.observable(block),
    contentListeners: ko.observable(0),
    selectedBlock: ko.observable(block),
    selectedTool: ko.observable(1),
    showGallery: ko.observable(false),
    canComposeBlocks: () => may,
    t: (key, params) => (params ? `${key} ${JSON.stringify(params)}` : key),
  };
  const plugin = addUndoStackExtensionMaker(passThrough)(vm);
  vm.startMultiple = () => vm.setUndoModeMerge();
  vm.stopMultiple = () => vm.setUndoModeOnce();
  plugin.init();
  compositionViewModel(vm);

  const Panel = Vue.extend(CompositionPanel);
  const panel = new Panel({ propsData: { vm } }).$mount();
  document.body.appendChild(panel.$el);
  mounted.push(panel);
  panel.openBlock(vm.composesInPanel() ? block : null);
  panel.showTool(vm.selectedTool());
  vm.selectedTool.subscribe(panel.showTool);
  return { vm, panel, block };
}

function closePanels() {
  mounted.splice(0).forEach((panel) => panel.$destroy());
  document.body.innerHTML = '';
}

module.exports = { openPanel, closePanels, composition, text, button };
