'use strict';

// The options of the crop tool: the ratio, the orientation, the size typed, and
// applying or leaving the crop. Bare Vue with an inline template, like the
// editor (see editor.template.js).
module.exports = `
  <div
    class="image-editor__options"
    data-editor-options
    role="group"
    :aria-label="messages.editor_tool_crop"
  >
    <div class="image-editor__ratios" role="group" :aria-label="messages.editor_crop_ratio">
      <button
        v-for="ratio in ratios"
        :key="ratio"
        type="button"
        class="image-editor__ratio"
        :data-editor-crop-ratio="ratio"
        :aria-pressed="crop.ratio === ratio ? 'true' : 'false'"
        @click="$emit('ratio', ratio)"
      >{{ ratioLabel(ratio) }}</button>
      <input
        type="text"
        class="image-editor__input image-editor__input--short"
        data-editor-crop-custom-ratio
        inputmode="text"
        autocomplete="off"
        maxlength="7"
        placeholder="5:2"
        :aria-label="messages.editor_crop_custom_ratio"
        :title="messages.editor_crop_custom_ratio"
        :value="isCustom ? crop.ratio : ''"
        @change="$emit('custom-ratio', $event)"
      />
    </div>
    <button
      type="button"
      class="image-editor__ratio"
      data-editor-crop-orientation
      :aria-pressed="crop.orientation === 'portrait' && crop.ratio !== 'free' && crop.ratio !== '1:1' ? 'true' : 'false'"
      :disabled="crop.ratio === 'free' || crop.ratio === '1:1'"
      :title="crop.ratio === 'free' || crop.ratio === '1:1' ? messages.editor_crop_portrait_unavailable : ''"
      @click="$emit('orientation')"
    >{{ messages.editor_crop_portrait }}</button>
    <label class="image-editor__field">
      <span class="image-editor__field-label">{{ messages.input_width }}</span>
      <input
        ref="cropWidth"
        type="number"
        min="1"
        step="1"
        inputmode="numeric"
        class="image-editor__input"
        data-editor-crop-width
        :value="crop.width"
        @change="$emit('size', 'width', $event)"
      />
    </label>
    <label class="image-editor__field">
      <span class="image-editor__field-label">{{ messages.input_height }}</span>
      <input
        ref="cropHeight"
        type="number"
        min="1"
        step="1"
        inputmode="numeric"
        class="image-editor__input"
        data-editor-crop-height
        :value="crop.height"
        @change="$emit('size', 'height', $event)"
      />
    </label>
    <button type="button" class="image-editor__secondary" data-editor-crop-cancel @click="$emit('cancel')">{{ messages.editor_crop_cancel }}</button>
    <button type="button" class="image-editor__save" data-editor-crop-apply @click="$emit('apply')">{{ messages.editor_crop_apply }}</button>
  </div>
`;
