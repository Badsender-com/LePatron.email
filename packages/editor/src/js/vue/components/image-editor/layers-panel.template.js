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
        draggable="true"
        @dragstart="dragStart($event, layer.id)"
        @dragover.prevent
        @drop.prevent="dropOn(index)"
      >
        <span class="lucide lucide-grip-vertical image-editor__layer-grip" aria-hidden="true"></span>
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
          data-editor-layer-locked
          :title="layer.locked ? messages.editor_layer_unlock : messages.editor_layer_lock"
          :aria-label="layer.locked ? messages.editor_layer_unlock : messages.editor_layer_lock"
          :aria-pressed="layer.locked ? 'true' : 'false'"
          @click="$emit('lock', layer.id)"
        >
          <span class="lucide" :class="layer.locked ? 'lucide-lock' : 'lucide-lock-open'" aria-hidden="true"></span>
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
    <div v-if="selected" class="image-editor__layer-details" data-editor-layer-details>
      <label class="image-editor__field">
        <span class="image-editor__field-label">{{ messages.editor_layer_name }}</span>
        <input
          type="text"
          class="image-editor__input"
          data-editor-layer-name
          maxlength="60"
          :value="selected.name"
          :placeholder="label({ ...selected, name: '' })"
          @change="$emit('name', $event.target.value)"
        />
      </label>
      <label class="image-editor__field">
        <span class="image-editor__field-label">{{ messages.editor_layer_opacity }}</span>
        <input
          type="range"
          min="0"
          max="100"
          step="1"
          class="image-editor__range"
          data-editor-layer-opacity
          :value="Math.round((selected.opacity == null ? 1 : selected.opacity) * 100)"
          :aria-valuetext="Math.round((selected.opacity == null ? 1 : selected.opacity) * 100) + ' %'"
          @input="$emit('opacity', { value: $event.target.value / 100, live: true })"
          @change="$emit('opacity', { value: $event.target.value / 100, live: false })"
        />
        <output class="image-editor__range-value">{{ Math.round((selected.opacity == null ? 1 : selected.opacity) * 100) }} %</output>
      </label>
      <button type="button" class="image-editor__secondary" data-editor-layer-duplicate @click="$emit('duplicate', selected.id)">
        <span class="lucide lucide-copy" aria-hidden="true"></span>
        {{ messages.editor_layer_duplicate }}
      </button>
    </div>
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
