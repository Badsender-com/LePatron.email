'use strict';

const STRUCTURE_TAB = require('./structure-tab-template.js');
const STYLES_TAB = require('./styles-tab-template.js');

// The panel of a composed block (composition-panel.js): what it is, then the
// tab that shows. `focusout` ends a run of typing, which is one undo step.
module.exports = `<div class="lp-comp" @focusout="endGesture">
  <template v-if="hasBlock">
    <div class="lp-comp__band">
      <span class="lucide lucide-layout-template" aria-hidden="true"></span>
      <span>{{ vm.t('block-builder-block-name') }}</span>
    </div>
    <p v-if="replacesExistingMarkup" class="lp-comp__notice">{{ vm.t('composition-replaces-markup') }}</p>
    <p v-if="rebuildsMarkup" class="lp-comp__notice">{{ vm.t('composition-rebuilds-markup') }}</p>
    <p v-if="refusal" class="lp-comp__notice lp-comp__notice--error" role="alert">{{ refusalMessage }}</p>

    <div v-if="tool === tools.CONTENT">
      <p v-if="contentElements.length === 0" class="lp-comp__empty">
        {{ noContentMessage }}
        <button v-if="contentIsEmpty" type="button" class="lp-comp__link" @click="vm.selectedTool(tools.STRUCTURE)">{{ vm.t('composition-open-structure') }}</button>
      </p>
      <section
        v-for="element in contentElements"
        :key="element.id"
        class="lp-comp__section"
        :class="{ 'lp-comp__section--on': element.id === selectedElementId }"
        :aria-label="labelFor(element)"
        @focusin="selectElement(element.id)"
        @click="selectElement(element.id)">
        <p class="lp-comp__title">{{ elementName(element) }}</p>
        <element-settings
          :element="element"
          :labels="settingsLabels"
          :group="contentGroup"
          :without="typedInCanvas(element)"
          :picks-image="false"
          @change="applySetting(element, $event)" />
      </section>
    </div>
${STRUCTURE_TAB}
${STYLES_TAB}
  </template>
</div>`;
