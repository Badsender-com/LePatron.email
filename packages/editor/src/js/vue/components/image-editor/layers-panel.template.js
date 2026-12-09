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
        :class="{ 'image-editor__layer--selected': selectedIds.includes(layer.id), 'image-editor__layer--hidden': !layer.visible, 'image-editor__layer--over': dragged && overIndex === index && dragged !== layer.id }"
        data-editor-layer
        :data-editor-layer-id="layer.id"
        :data-editor-layer-index="index"
      >
        <span
          class="lucide lucide-grip-vertical image-editor__layer-grip"
          data-editor-layer-grip
          aria-hidden="true"
          @pointerdown.prevent="startDrag($event, layer.id)"
        ></span>
        <button
          type="button"
          class="image-editor__layer-name"
          data-editor-layer-select
          :title="label(layer)"
          :aria-pressed="selectedIds.includes(layer.id) ? 'true' : 'false'"
          @click="$emit('select', layer.id, $event.shiftKey || $event.ctrlKey || $event.metaKey)"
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
    <div
      v-if="selectedIds.length"
      class="image-editor__align"
      data-editor-align
      role="group"
      :aria-label="selectedIds.length > 1 ? messages.editor_align_selection : messages.editor_align_image"
    >
      <button
        v-for="[edge, icon] in alignEdges"
        :key="edge"
        type="button"
        class="image-editor__icon-button"
        :data-editor-align-edge="edge"
        :title="messages['editor_align_' + edge]"
        :aria-label="messages['editor_align_' + edge]"
        @click="$emit('align', edge)"
      >
        <span class="lucide" :class="icon" aria-hidden="true"></span>
      </button>
      <button
        type="button"
        class="image-editor__icon-button"
        data-editor-distribute="horizontal"
        :disabled="selectedIds.length < 3"
        :title="messages.editor_distribute_horizontal"
        :aria-label="messages.editor_distribute_horizontal"
        @click="$emit('distribute', 'horizontal')"
      >
        <span class="lucide lucide-align-horizontal-distribute-center" aria-hidden="true"></span>
      </button>
      <button
        type="button"
        class="image-editor__icon-button"
        data-editor-distribute="vertical"
        :disabled="selectedIds.length < 3"
        :title="messages.editor_distribute_vertical"
        :aria-label="messages.editor_distribute_vertical"
        @click="$emit('distribute', 'vertical')"
      >
        <span class="lucide lucide-align-vertical-distribute-center" aria-hidden="true"></span>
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
      <template v-if="selected.type === 'text'">
      <div class="image-editor__field">
        <span class="image-editor__field-label">{{ messages.editor_text_color }}</span>
      <color-field
        :value="selected.color"
        :label="messages.editor_text_color"
        data-editor-text-color
        @input="colorTo"
      />
      </div>
      <div class="image-editor__field">
        <span class="image-editor__field-label">{{ messages.editor_text_align }}</span>
      <div class="image-editor__ratios" role="group" :aria-label="messages.editor_text_align">
        <button
          v-for="align in aligns"
          :key="align"
          type="button"
          class="image-editor__icon-button"
          :data-editor-text-align="align"
          :title="messages['editor_text_align_' + align]"
          :aria-label="messages['editor_text_align_' + align]"
          :aria-pressed="selected.align === align ? 'true' : 'false'"
          @click="$emit('style', { align: align })"
        >
          <span class="lucide" :class="'lucide-align-' + align" aria-hidden="true"></span>
        </button>
      </div>
      <button
        v-if="selected.height != null"
        type="button"
        class="image-editor__icon-button"
        data-editor-text-valign
        :data-editor-text-valign-is="selected.verticalAlign"
        :title="valignTitle"
        :aria-label="valignTitle"
        @click="nextVerticalAlign"
      >
        <span class="lucide" :class="'lucide-valign-' + selected.verticalAlign" aria-hidden="true"></span>
      </button>
      </div>
        <label class="image-editor__field">
          <span class="image-editor__field-label">{{ messages.editor_text_line_height }}</span>
          <input
            type="number"
            min="0.8"
            max="3"
            step="0.1"
            inputmode="decimal"
            class="image-editor__input image-editor__input--decimal"
            data-editor-text-line-height
            :value="selected.lineHeight"
            @change="numberTo('lineHeight', $event, 0.8)"
          />
        </label>
        <label class="image-editor__field">
          <span class="image-editor__field-label">{{ messages.editor_text_letter_spacing }}</span>
          <input
            type="number"
            min="-10"
            max="100"
            step="0.5"
            inputmode="decimal"
            class="image-editor__input image-editor__input--decimal"
            data-editor-text-letter-spacing
            :value="selected.letterSpacing"
            @change="numberTo('letterSpacing', $event, -10)"
          />
        </label>
        <button
          type="button"
          class="image-editor__secondary"
          data-editor-text-underline
          :aria-pressed="selected.underline ? 'true' : 'false'"
          @click="$emit('style', { underline: !selected.underline })"
        >
          <span class="lucide lucide-underline" aria-hidden="true"></span>
          {{ messages.editor_text_underline }}
        </button>
      </template>
      <div v-if="selected.type === 'rectangle' || selected.type === 'ellipse'" class="image-editor__field">
        <span class="image-editor__field-label">{{ messages.editor_shape_color }}</span>
        <color-field
          :value="selected.color"
          :label="messages.editor_shape_color"
          data-editor-shape-color
          @input="colorTo"
        />
      </div>
      <stroke-options
        v-if="selected.type !== 'image'"
        :layer="selected"
        :label="messages.editor_stroke"
        :messages="messages"
        @stroke="(stroke, id) => $emit('stroke', stroke, id)"
      />
      <button type="button" class="image-editor__secondary" data-editor-layer-duplicate @click="$emit('duplicate', selected.id)">
        <span class="lucide lucide-copy" aria-hidden="true"></span>
        {{ messages.editor_layer_duplicate }}
      </button>
    </div>
  </aside>
`;
