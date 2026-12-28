'use strict';

const Vue = require('vue/dist/vue.common');
const {
  CompositionPanel,
} = require('./components/composition-panel/composition-panel.js');
const { TOOLS } = require('../ext/composition-panel/view-model.js');

// Mounts the panel of a composed block in the left bar, and what the
// « Structure » tab does to the canvas.
//
// One panel for three tabs: it holds the composition being edited, which must
// not be read again at each change of tab. It is moved to the tab that shows,
// into a host the toolbox keeps outside Knockout's hands (toolbox.tmpl.html).

const CANVAS_ID = 'main-wysiwyg-area';
const STRUCTURE_CLASS = 'lp-structure-mode';
const VEIL_EVENTS = ['mousedown', 'click', 'dblclick'];

let teardown = null;

/**
 * The veil of « Structure »: the rest of the email is out of reach, and a
 * click on it leaves the tab. Heard before the canvas's own handlers, which
 * would select what is under it or start a text editor there.
 *
 * @param {Object} vm
 * @param {HTMLElement} canvas
 * @returns {Function} stops listening
 */
function listenOnVeil(vm, canvas) {
  const onEvent = (event) => {
    if (!vm.showsStructure()) return;
    if (event.target.closest('.editable.block.selected')) return;
    event.preventDefault();
    event.stopPropagation();
    if (event.type === 'click') vm.selectedTool(TOOLS.CONTENT);
  };
  VEIL_EVENTS.forEach((type) => canvas.addEventListener(type, onEvent, true));
  return () =>
    VEIL_EVENTS.forEach((type) =>
      canvas.removeEventListener(type, onEvent, true)
    );
}

module.exports = {
  viewModel() {},

  init(vm) {
    // Without the composition's own view-model, there is nothing to show.
    if (!vm.composesInPanel) return;

    const Panel = Vue.extend(CompositionPanel);
    const panel = new Panel({ propsData: { vm } }).$mount();

    const place = () => {
      const host = document.querySelector(
        `[data-composition-host="${vm.selectedTool()}"]`
      );
      if (host && panel.$el.parentNode !== host) host.appendChild(panel.$el);
      panel.showTool(vm.selectedTool());
    };
    const open = () =>
      panel.openBlock(vm.composesInPanel() ? vm.selectedBlock() : null);

    const canvas = document.getElementById(CANVAS_ID);
    const mark = (on) => canvas && canvas.classList.toggle(STRUCTURE_CLASS, on);

    const subscriptions = [
      vm.selectedTool.subscribe(place),
      vm.selectedBlock.subscribe(open),
      vm.composesInPanel.subscribe(open),
      vm.showsStructure.subscribe(mark),
    ];
    const stopListening = canvas ? listenOnVeil(vm, canvas) : () => {};
    vm.selectInComposition = panel.selectTarget;
    place();
    open();

    teardown = () => {
      subscriptions.forEach((subscription) => subscription.dispose());
      stopListening();
      vm.selectInComposition = null;
      panel.$destroy();
    };
  },

  dispose() {
    if (teardown) teardown();
    teardown = null;
  },
};
