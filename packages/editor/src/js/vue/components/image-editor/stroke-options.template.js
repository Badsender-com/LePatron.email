'use strict';

// An outline: its colour and its width in px, none with a width of 0. Bare Vue
// with an inline template, like the editor (see editor.template.js).
module.exports = `
  <div class="image-editor__field image-editor__stroke" data-editor-stroke role="group" :aria-label="label">
    <span class="image-editor__field-label">{{ label }}</span>
    <color-field
      :value="color"
      :label="messages.editor_stroke_color"
      data-editor-stroke-color
      @input="colorTo"
    />
    <input
      type="number"
      min="0"
      max="50"
      step="1"
      inputmode="numeric"
      class="image-editor__input image-editor__input--short"
      data-editor-stroke-width
      :aria-label="messages.editor_stroke_width"
      :title="messages.editor_stroke_width"
      :value="width"
      @change="widthTo($event)"
    />
  </div>
`;
