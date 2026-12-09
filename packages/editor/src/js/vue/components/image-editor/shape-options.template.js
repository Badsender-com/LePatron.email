'use strict';

// The options of the shape tool: adding a rectangle, an ellipse, an arrow or a star, and the
// colour of the one selected. Bare Vue with an inline template, like the
// editor (see editor.template.js).
module.exports = `
  <div
    class="image-editor__options"
    data-editor-options
    role="group"
    :aria-label="messages.editor_tool_shape"
  >
    <button
      v-for="[type, icon] in kinds"
      :key="type"
      type="button"
      class="image-editor__secondary"
      :data-editor-shape-add="type"
      @click="$emit('add', type)"
    >
      <span class="lucide" :class="icon" aria-hidden="true"></span>
      {{ messages['editor_shape_' + type] }}
    </button>
    <color-field
      v-if="layer"
      :value="layer.color"
      :label="messages.editor_shape_color"
      data-editor-shape-color
      @input="colorTo"
    />
    <label v-if="layer && layer.type === 'star'" class="image-editor__field">
      <span class="image-editor__field-label">{{ messages.editor_star_points }}</span>
      <input
        type="number"
        :min="min"
        :max="max"
        step="1"
        inputmode="numeric"
        class="image-editor__input image-editor__input--short"
        data-editor-star-points
        :value="layer.points"
        @change="pointsTo($event)"
      />
    </label>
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
