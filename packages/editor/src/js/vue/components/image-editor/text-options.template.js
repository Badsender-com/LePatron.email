'use strict';

// The options of the text tool: adding a text, and the words, size, colour,
// weight, slant and alignment of the one selected. Bare Vue with an inline
// template, like the editor (see editor.template.js).
module.exports = `
  <div
    class="image-editor__options image-editor__options--dense"
    data-editor-options
    role="group"
    :aria-label="messages.editor_tool_text"
  >
    <button
      type="button"
      class="image-editor__icon-button image-editor__icon-button--primary"
      data-editor-text-add
      :title="messages.editor_text_add"
      :aria-label="messages.editor_text_add"
      @click="$emit('add')"
    >
      <span class="lucide lucide-plus" aria-hidden="true"></span>
    </button>
    <template v-if="layer">
      <textarea
        ref="words"
        rows="1"
        class="image-editor__input image-editor__input--words image-editor__textarea"
        data-editor-text-words
        :aria-label="messages.editor_text_words"
        :placeholder="messages.editor_text_words"
        :title="messages.editor_text_words_hint"
        :value="layer.text"
        @change="$emit('text', $event.target.value)"
      ></textarea>
      <input
        ref="size"
        type="number"
        min="1"
        max="2000"
        step="1"
        inputmode="numeric"
        class="image-editor__input image-editor__input--short"
        data-editor-text-size
        :aria-label="messages.editor_text_size"
        :title="messages.editor_text_size"
        :value="layer.fontSize"
        @change="sizeTo($event)"
      />
      <select
        class="image-editor__select"
        data-editor-text-font
        :aria-label="messages.editor_text_font"
        :title="messages.editor_text_font"
        @change="$emit('style', { fontFamily: $event.target.value })"
      >
        <optgroup
          v-for="group in groups"
          :key="group.id"
          :label="messages['editor_font_group_' + group.id]"
        >
          <option
            v-for="family in group.families"
            :key="family"
            :value="family"
            :selected="family === layer.fontFamily"
          >{{ family }}</option>
        </optgroup>
      </select>
      <color-field
        :value="layer.color"
        :label="messages.editor_text_color"
        data-editor-text-color
        @input="colorTo"
      />
      <button
        type="button"
        class="image-editor__icon-button"
        data-editor-text-bold
        :title="messages.editor_text_bold"
        :aria-label="messages.editor_text_bold"
        :aria-pressed="layer.bold ? 'true' : 'false'"
        @click="$emit('style', { bold: !layer.bold })"
      >
        <span class="lucide lucide-bold" aria-hidden="true"></span>
      </button>
      <button
        type="button"
        class="image-editor__icon-button"
        data-editor-text-italic
        :title="messages.editor_text_italic"
        :aria-label="messages.editor_text_italic"
        :aria-pressed="layer.italic ? 'true' : 'false'"
        @click="$emit('style', { italic: !layer.italic })"
      >
        <span class="lucide lucide-italic" aria-hidden="true"></span>
      </button>
      <div class="image-editor__ratios" role="group" :aria-label="messages.editor_text_align">
        <button
          v-for="align in aligns"
          :key="align"
          type="button"
          class="image-editor__icon-button"
          :data-editor-text-align="align"
          :title="messages['editor_text_align_' + align]"
          :aria-label="messages['editor_text_align_' + align]"
          :aria-pressed="layer.align === align ? 'true' : 'false'"
          @click="$emit('style', { align: align })"
        >
          <span class="lucide" :class="'lucide-align-' + align" aria-hidden="true"></span>
        </button>
      </div>
      <button
        v-if="layer.height != null"
        type="button"
        class="image-editor__icon-button"
        data-editor-text-valign
        :data-editor-text-valign-is="layer.verticalAlign"
        :title="valignTitle"
        :aria-label="valignTitle"
        @click="nextVerticalAlign"
      >
        <span class="lucide" :class="'lucide-valign-' + layer.verticalAlign" aria-hidden="true"></span>
      </button>
      <button
        v-if="layer.width != null || layer.height != null"
        type="button"
        class="image-editor__icon-button"
        data-editor-text-fit
        :title="messages.editor_text_fit"
        :aria-label="messages.editor_text_fit"
        @click="$emit('box')"
      >
        <span class="lucide lucide-scaling" aria-hidden="true"></span>
      </button>
      <button
        type="button"
        class="image-editor__icon-button"
        data-editor-more
        :aria-expanded="more ? 'true' : 'false'"
        :title="messages.editor_more_options"
        :aria-label="messages.editor_more_options"
        :aria-pressed="more ? 'true' : 'false'"
        @click="more = !more"
      >
        <span class="lucide lucide-sliders-horizontal" aria-hidden="true"></span>
      </button>
      <div v-if="more" class="image-editor__second-level" data-editor-second-level>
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
            :value="layer.lineHeight"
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
            :value="layer.letterSpacing"
            @change="numberTo('letterSpacing', $event, -10)"
          />
        </label>
        <button
          type="button"
          class="image-editor__icon-button"
          data-editor-text-underline
          :title="messages.editor_text_underline"
          :aria-label="messages.editor_text_underline"
          :aria-pressed="layer.underline ? 'true' : 'false'"
          @click="$emit('style', { underline: !layer.underline })"
        >
          <span class="lucide lucide-underline" aria-hidden="true"></span>
        </button>
        <stroke-options
          :layer="layer"
          :label="messages.editor_stroke"
          :messages="messages"
          @stroke="(stroke, id) => $emit('stroke', stroke, id)"
        />
      </div>
    </template>
    <p v-else class="image-editor__hint" data-editor-text-hint>{{ messages.editor_text_hint }}</p>
  </div>
`;
