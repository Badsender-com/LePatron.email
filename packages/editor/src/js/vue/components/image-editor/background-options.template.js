'use strict';

// The options of the background tool: the colour behind the image, which shows
// wherever it is transparent. Bare Vue with an inline template, like the
// editor (see editor.template.js).
module.exports = `
  <div
    class="image-editor__options"
    data-editor-options
    role="group"
    :aria-label="messages.editor_tool_background"
  >
    <color-field
      :value="background"
      :label="messages.editor_background_color"
      data-editor-background-color
      @input="colorTo"
    />
    <button
      type="button"
      class="image-editor__secondary"
      data-editor-background-none
      :disabled="!background"
      @click="$emit('style', { color: null })"
    >{{ messages.editor_background_none }}</button>
    <p class="image-editor__hint" data-editor-background-hint>{{ messages.editor_background_hint }}</p>
  </div>
`;
