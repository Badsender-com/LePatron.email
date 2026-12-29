'use strict';

const Vue = require('vue/dist/vue.common');
const {
  CompositionPanel,
} = require('./components/composition-panel/composition-panel.js');

// Mounts the panel of a composed block in the left bar.
//
// One panel for its two tabs: it holds the composition being edited, which must
// not be read again at each change of tab. It is moved to the tab that shows,
// into a host the toolbox keeps outside Knockout's hands (toolbox.tmpl.html).

let teardown = null;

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

    const subscriptions = [
      vm.selectedTool.subscribe(place),
      vm.selectedBlock.subscribe(open),
      vm.composesInPanel.subscribe(open),
    ];
    vm.selectInComposition = panel.selectTarget;
    place();
    open();

    teardown = () => {
      subscriptions.forEach((subscription) => subscription.dispose());
      vm.selectInComposition = null;
      panel.$destroy();
    };
  },

  dispose() {
    if (teardown) teardown();
    teardown = null;
  },
};
