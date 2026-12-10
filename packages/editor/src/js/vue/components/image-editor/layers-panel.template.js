'use strict';

// The layers, the one in front first: what is on top of the list is on top of
// the image. Bare Vue with an inline template, like the editor (see
// editor.template.js).
module.exports = `
  <aside class="image-editor__layers" data-editor-layers :aria-label="messages.editor_layers">
    <h3 class="image-editor__layers-title">{{ messages.editor_layers }}</h3>
    <ul class="image-editor__layer-list">
      <li
        v-for="(layer, index) in inFront"
        :key="layer.id"
        class="image-editor__layer"
        :class="{ 'image-editor__layer--selected': layer.id === selectedId, 'image-editor__layer--hidden': !layer.visible }"
        data-editor-layer
        :data-editor-layer-id="layer.id"
      >
        <button
          type="button"
          class="image-editor__layer-name"
          data-editor-layer-select
          :title="label(layer)"
          :aria-pressed="layer.id === selectedId ? 'true' : 'false'"
          @click="$emit('select', layer.id)"
        >
          <span class="lucide" :class="icons[layer.type]" aria-hidden="true"></span>
          <span class="image-editor__layer-label">{{ label(layer) }}</span>
        </button>
        <button
          type="button"
          class="image-editor__icon-button"
          data-editor-layer-visible
          :title="layer.visible ? messages.editor_layer_hide : messages.editor_layer_show"
          :aria-label="layer.visible ? messages.editor_layer_hide : messages.editor_layer_show"
          :aria-pressed="layer.visible ? 'false' : 'true'"
          @click="$emit('toggle', layer.id)"
        >
          <span class="lucide" :class="layer.visible ? 'lucide-eye' : 'lucide-eye-off'" aria-hidden="true"></span>
        </button>
        <button
          type="button"
          class="image-editor__icon-button"
          data-editor-layer-forward
          :title="messages.editor_layer_forward"
          :aria-label="messages.editor_layer_forward"
          :disabled="index === 0"
          @click="$emit('move', { id: layer.id, where: 'forward' })"
        >
          <span class="lucide lucide-arrow-up" aria-hidden="true"></span>
        </button>
        <button
          type="button"
          class="image-editor__icon-button"
          data-editor-layer-backward
          :title="messages.editor_layer_backward"
          :aria-label="messages.editor_layer_backward"
          :disabled="index === inFront.length - 1"
          @click="$emit('move', { id: layer.id, where: 'backward' })"
        >
          <span class="lucide lucide-arrow-down" aria-hidden="true"></span>
        </button>
        <button
          type="button"
          class="image-editor__icon-button"
          data-editor-layer-remove
          :title="messages.editor_layer_remove"
          :aria-label="messages.editor_layer_remove"
          @click="$emit('remove', layer.id)"
        >
          <span class="lucide lucide-trash-2" aria-hidden="true"></span>
        </button>
      </li>
    </ul>
    <angle-control
      v-if="selected"
      class="image-editor__layer-angle"
      :value="selected.rotation"
      :label="messages.editor_angle_layer"
      :min="0"
      :max="360"
      :messages="messages"
      @commit="$emit('rotate', $event)"
    />
  </aside>
`;
