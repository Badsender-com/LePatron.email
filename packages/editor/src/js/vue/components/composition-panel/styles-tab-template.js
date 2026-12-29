'use strict';

// « Styles »: where the selection sits, then its settings and those of what
// holds it, the closest first: the element, its row, the block.
module.exports = `    <div v-else-if="tool === tools.STYLE">
      <nav class="lp-comp__crumbs" :aria-label="vm.t('composition-place')">
        <button type="button" class="lp-comp__crumb" :aria-current="selection ? null : 'true'" @click="selectElement(null)">{{ vm.t('composition-block') }}</button>
        <template v-if="selectedRow">
          <span class="lucide lucide-chevron-right" aria-hidden="true"></span>
          <button type="button" class="lp-comp__crumb" :aria-current="isRowSelected(selectedRow) ? 'true' : null" @click="selectRow(selectedRow.id)">{{ rowTitle }}</button>
        </template>
        <template v-if="selected">
          <template v-if="selectedRow.columns.length > 1">
            <span class="lucide lucide-chevron-right" aria-hidden="true"></span>
            <span>{{ vm.t('block-builder-column-label', { n: activeColumnPlace.column }) }}</span>
          </template>
          <span class="lucide lucide-chevron-right" aria-hidden="true"></span>
          <span class="lp-comp__crumb" aria-current="true">{{ elementName(selected) }}</span>
        </template>
      </nav>

      <section v-if="selected" class="lp-comp__section lp-comp__section--on">
        <p class="lp-comp__title">{{ elementName(selected) }}</p>
        <element-settings
          :element="selected"
          :labels="settingsLabels"
          :group="stylesGroup"
          @change="applySetting(selected, $event)" />
      </section>

      <section v-if="selectedRowSpaces" class="lp-comp__section">
        <p class="lp-comp__title">{{ rowTitle }}</p>
        <div class="lp-comp__line">
          <label :for="'lp-comp-stack-' + _uid">{{ vm.t('block-builder-stack-spacing') }}</label>
          <span class="bb-settings__number"><input :id="'lp-comp-stack-' + _uid" type="number" min="0" :max="maxStackSpacing" :value="selectedRowStackSpacing" @change="onStackSpacingChange($event)" /><span class="bb-settings__unit" aria-hidden="true">px</span></span>
        </div>
      </section>

      <section class="lp-comp__section">
        <p class="lp-comp__title">{{ vm.t('composition-block') }}</p>
        <div class="lp-comp__line">
          <label :for="'lp-comp-bg-' + _uid">{{ vm.t('block-builder-field-background') }}</label>
          <span class="bb-settings__color">
            <color-field :id="'lp-comp-bg-' + _uid" opaque :value="hasBlockBackground ? blockSettings.backgroundColor : null" :label="vm.t('block-builder-field-background')" @input="setBlock('backgroundColor', $event)" />
            <label class="bb-settings__hex" :for="'lp-comp-bg-' + _uid" aria-hidden="true">{{ hasBlockBackground ? blockSettings.backgroundColor : vm.t('composition-none') }}</label>
            <button v-if="hasBlockBackground" type="button" class="lp-comp__clear" :title="vm.t('composition-no-background')" :aria-label="vm.t('composition-no-background')" @click="clearBlockBackground"><span class="lucide lucide-x" aria-hidden="true"></span></button>
          </span>
        </div>
        <div v-for="spacing in spacings" :key="spacing.key" class="lp-comp__line">
          <label :for="'lp-comp-' + spacing.key + _uid">{{ vm.t(spacing.labelKey) }}</label>
          <span class="bb-settings__number"><input :id="'lp-comp-' + spacing.key + _uid" type="number" min="0" :max="maxBlockSpacing" :value="blockSettings[spacing.key]" @change="onBlockSpacing($event, spacing.key)" /><span class="bb-settings__unit" aria-hidden="true">px</span></span>
        </div>
      </section>
    </div>`;
