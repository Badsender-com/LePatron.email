'use strict';

// The options of the shape tool: adding a rectangle or an ellipse, and the
// colour of the one selected. Bare Vue with an inline template, like the
// editor (see editor.template.js).
module.exports = `
  <div
    class="image-editor__options"
    data-editor-options
    role="group"
    :aria-label="messages.editor_tool_shape"
  >
    <button type="button" class="image-editor__secondary" data-editor-shape-add="rectangle" @click="$emit('add', 'rectangle')">
      <span class="lucide lucide-square" aria-hidden="true"></span>
      {{ messages.editor_shape_rectangle }}
    </button>
    <button type="button" class="image-editor__secondary" data-editor-shape-add="ellipse" @click="$emit('add', 'ellipse')">
      <span class="lucide lucide-circle" aria-hidden="true"></span>
      {{ messages.editor_shape_ellipse }}
    </button>
    <color-field
      v-if="layer"
      :value="layer.color"
      :label="messages.editor_shape_color"
      data-editor-shape-color
      @input="colorTo"
    />
    <stroke-options
      v-if="layer"
      :layer="layer"
      :label="messages.editor_stroke"
      :messages="messages"
      @stroke="(stroke, id) => $emit('stroke', stroke, id)"
    />
    <p v-if="!layer" class="image-editor__hint" data-editor-shape-hint>{{ messages.editor_shape_hint }}</p>
  </div>
`;
