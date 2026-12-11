'use strict';

// The options of the shadow tool: a drop shadow on the base image, or on the
// layer selected, with its colour, its offset and its blur. Bare Vue with an
// inline template, like the editor (see editor.template.js).
module.exports = `
  <div
    class="image-editor__options"
    data-editor-options
    role="group"
    :aria-label="messages.editor_tool_shadow"
  >
    <select
      v-if="layer"
      v-model="editing"
      class="image-editor__select image-editor__select--target"
      data-editor-shadow-target
      :aria-label="messages.editor_shadow_target"
      :title="messages.editor_shadow_target"
    >
      <option value="base">{{ messages.editor_corners_base }}</option>
      <option value="layer">{{ layerLabel }}</option>
    </select>
    <button
      v-if="!shadow"
      type="button"
      class="image-editor__secondary"
      data-editor-shadow-add
      @click="add"
    >{{ messages.editor_shadow_add }}</button>
    <template v-else>
      <color-field
        :value="shadow.color"
        :label="messages.editor_shadow_color"
        data-editor-shadow-color
        @input="colorTo"
      />
      <label v-for="field in fields" :key="field.name" class="image-editor__field">
        <span class="image-editor__field-label" aria-hidden="true">{{ field.label(messages) }}</span>
        <input
          type="number"
          :min="field.min"
          step="1"
          inputmode="numeric"
          class="image-editor__input image-editor__input--short"
          :data-editor-shadow-field="field.name"
          :aria-label="messages['editor_shadow_' + field.name]"
          :title="messages['editor_shadow_' + field.name]"
          :value="shadow[field.name]"
          @change="numberTo(field.name, $event)"
        />
      </label>
      <button
        type="button"
        class="image-editor__icon-button"
        data-editor-shadow-remove
        :title="messages.editor_shadow_remove"
        :aria-label="messages.editor_shadow_remove"
        @click="remove"
      >
        <span class="lucide lucide-trash-2" aria-hidden="true"></span>
      </button>
    </template>
  </div>
`;
