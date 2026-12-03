'use strict';

// The options of the adjust tool: black and white, brightness and contrast of
// the base image. Bare Vue with an inline template, like the editor (see
// editor.template.js).
module.exports = `
  <div
    class="image-editor__options"
    data-editor-options
    role="group"
    :aria-label="messages.editor_tool_adjust"
  >
    <button
      type="button"
      class="image-editor__ratio"
      data-editor-adjust-grayscale
      :aria-pressed="adjustments.grayscale ? 'true' : 'false'"
      @click="$emit('adjust', { values: { grayscale: !adjustments.grayscale }, live: false })"
    >{{ messages.editor_adjust_grayscale }}</button>
    <label v-for="slider in sliders" :key="slider.name" class="image-editor__field">
      <span class="lucide" :class="'lucide-' + slider.icon" aria-hidden="true"></span>
      <input
        type="range"
        class="image-editor__range"
        :data-editor-adjust="slider.name"
        :min="slider.min"
        :max="slider.max"
        :step="slider.step"
        :aria-label="messages['editor_adjust_' + slider.name]"
        :title="messages['editor_adjust_' + slider.name]"
        :value="adjustments[slider.name]"
        @input="send(slider.name, $event, true)"
        @change="send(slider.name, $event, false)"
      />
      <output class="image-editor__adjust-value" :data-editor-adjust-value="slider.name">{{ shown(slider.name) }}</output>
    </label>
    <button
      type="button"
      class="image-editor__icon-button"
      data-editor-adjust-reset
      :title="messages.editor_adjust_reset"
      :aria-label="messages.editor_adjust_reset"
      :disabled="neutral"
      @click="$emit('reset')"
    >
      <span class="lucide lucide-rotate-ccw" aria-hidden="true"></span>
    </button>
  </div>
`;
