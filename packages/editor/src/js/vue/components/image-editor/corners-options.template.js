'use strict';

// The options of the corners tool: the radius of the base image, or of the
// image or rectangle selected, for the four corners at once or each on its
// own. Bare Vue with an inline template, like the editor (see
// editor.template.js).
module.exports = `
  <div
    class="image-editor__options"
    data-editor-options
    role="group"
    :aria-label="messages.editor_tool_corners"
  >
    <div v-if="layer" class="image-editor__ratios" role="group" :aria-label="messages.editor_tool_corners">
      <button
        type="button"
        class="image-editor__ratio"
        data-editor-corners-target="base"
        :aria-pressed="editing === 'base' ? 'true' : 'false'"
        @click="editing = 'base'"
      >{{ messages.editor_corners_base }}</button>
      <button
        type="button"
        class="image-editor__ratio"
        data-editor-corners-target="layer"
        :aria-pressed="editing === 'layer' ? 'true' : 'false'"
        @click="editing = 'layer'"
      >{{ layerLabel }}</button>
    </div>
    <label v-if="linked" class="image-editor__field">
      <span class="image-editor__field-label">{{ messages.editor_corners_radius }}</span>
      <input
        type="number"
        min="0"
        :max="max"
        step="1"
        inputmode="numeric"
        class="image-editor__input"
        data-editor-corners-all
        :value="corners.topLeft"
        @change="radiusTo($event)"
      />
    </label>
    <label v-for="name in names" v-else :key="name" class="image-editor__field">
      <svg class="image-editor__corner-icon" viewBox="0 0 20 20" aria-hidden="true" focusable="false">
        <rect x="3" y="3" width="14" height="14" rx="2" class="image-editor__corner-frame" />
        <path :d="paths[name]" class="image-editor__corner-arc" />
      </svg>
      <input
        type="number"
        min="0"
        :max="max"
        step="1"
        inputmode="numeric"
        class="image-editor__input image-editor__input--short"
        :data-editor-corner="name"
        :aria-label="messages['editor_corner_' + name]"
        :title="messages['editor_corner_' + name]"
        :value="corners[name]"
        @change="radiusTo($event, name)"
      />
    </label>
    <button
      type="button"
      class="image-editor__icon-button"
      data-editor-corners-link
      :title="messages.editor_corners_link"
      :aria-label="messages.editor_corners_link"
      :aria-pressed="linked ? 'true' : 'false'"
      @click="toggleLink"
    >
      <span class="lucide" :class="linked ? 'lucide-link' : 'lucide-link-2-off'" aria-hidden="true"></span>
    </button>
  </div>
`;
