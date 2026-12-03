'use strict';

// The options of the image tool: another picture laid over this one, from the
// computer or from the gallery. Bare Vue with an inline template, like the
// editor (see editor.template.js).
module.exports = `
  <div
    class="image-editor__options"
    data-editor-options
    role="group"
    :aria-label="messages.editor_tool_image"
  >
    <input
      ref="file"
      type="file"
      accept="image/png,image/jpeg,image/webp"
      hidden
      tabindex="-1"
      data-editor-image-file
      @change="onFile"
    />
    <button
      type="button"
      class="image-editor__secondary"
      data-editor-image-from-file
      :disabled="busy"
      @click="$refs.file.click()"
    >{{ messages.editor_image_from_file }}</button>
    <button
      type="button"
      class="image-editor__secondary"
      data-editor-image-from-gallery
      :disabled="busy || !canPick"
      :title="canPick ? '' : messages.editor_image_no_gallery"
      @click="$emit('gallery')"
    >{{ messages.editor_image_from_gallery }}</button>
    <p v-if="error" class="image-editor__warning" data-editor-image-error role="alert">{{ error }}</p>
  </div>
`;
