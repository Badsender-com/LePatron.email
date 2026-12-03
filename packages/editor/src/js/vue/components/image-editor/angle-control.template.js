'use strict';

// An angle, in degrees, read and set by hand: a field for the exact value, and a
// button that takes the angle off. The handle on the canvas is for the big moves.
// Bare Vue with an inline template, like the editor (see editor.template.js).
module.exports = `
  <div class="image-editor__angle" role="group" :aria-label="label" data-editor-angle-control>
    <span v-if="showLabel" class="image-editor__field-label">{{ label }}</span>
    <input
      ref="field"
      type="number"
      class="image-editor__input image-editor__input--short"
      data-editor-angle-value
      :min="min"
      :max="max"
      step="0.1"
      inputmode="decimal"
      :aria-label="label"
      :title="label"
      :value="value"
      @change="fieldTo($event)"
    />
    <span class="image-editor__angle-unit" aria-hidden="true">°</span>
    <button
      type="button"
      class="image-editor__icon-button"
      data-editor-angle-reset
      :title="messages.editor_angle_reset"
      :aria-label="messages.editor_angle_reset"
      :disabled="value === 0"
      @click="$emit('commit', 0)"
    >
      <span class="lucide lucide-rotate-ccw" aria-hidden="true"></span>
    </button>
  </div>
`;
