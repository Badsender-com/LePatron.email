'use strict';

// The options of the transform tool: the angle of the image, turning it a
// quarter and mirroring it. Bare Vue with an inline template, like the editor
// (see editor.template.js).
module.exports = `
  <div
    class="image-editor__options"
    data-editor-options
    role="toolbar"
    :aria-label="messages.editor_tool_transform"
  >
    <angle-control
      :value="tilt"
      :label="messages.editor_angle_base"
      :show-label="false"
      :messages="messages"
      @commit="$emit('tilt', $event)"
    />
    <button type="button" class="image-editor__option" data-editor-rotate-left @click="$emit('rotate', -90)">
      <span class="lucide lucide-rotate-ccw" aria-hidden="true"></span>
      <span class="image-editor__option-label">{{ messages.rotate_left }}</span>
    </button>
    <button type="button" class="image-editor__option" data-editor-rotate-right @click="$emit('rotate', 90)">
      <span class="lucide lucide-rotate-cw" aria-hidden="true"></span>
      <span class="image-editor__option-label">{{ messages.rotate_right }}</span>
    </button>
    <button type="button" class="image-editor__option" data-editor-mirror-horizontal @click="$emit('mirror', 'x')">
      <span class="lucide lucide-flip-horizontal-2" aria-hidden="true"></span>
      <span class="image-editor__option-label">{{ messages.horizontal_mirror }}</span>
    </button>
    <button type="button" class="image-editor__option" data-editor-mirror-vertical @click="$emit('mirror', 'y')">
      <span class="lucide lucide-flip-vertical-2" aria-hidden="true"></span>
      <span class="image-editor__option-label">{{ messages.vertical_mirror }}</span>
    </button>
  </div>
`;
