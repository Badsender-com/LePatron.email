'use strict';

// The gallery, to pick a picture from: a dialog over the editor. Bare Vue with
// an inline template, like the editor (see editor.template.js).
module.exports = `
  <div
    ref="dialog"
    class="image-editor__confirm"
    role="dialog"
    aria-modal="true"
    aria-labelledby="image-editor-gallery-title"
    tabindex="-1"
    data-editor-gallery
    @keydown.esc.stop="$emit('close')"
  >
    <div class="image-editor__confirm-card image-editor__picker">
      <div class="image-editor__picker-head">
        <p id="image-editor-gallery-title" class="image-editor__confirm-title">{{ messages.editor_gallery_title }}</p>
        <button
          ref="close"
          type="button"
          class="image-editor__icon-button"
          data-editor-gallery-close
          :title="messages.cancel"
          :aria-label="messages.cancel"
          @click="$emit('close')"
        >
          <span class="lucide lucide-x" aria-hidden="true"></span>
        </button>
      </div>
      <p v-if="loading" class="image-editor__hint" role="status" data-editor-gallery-loading>{{ messages.editor_gallery_loading }}</p>
      <p v-else-if="failed" class="image-editor__warning" role="alert" data-editor-gallery-failed>{{ messages.editor_gallery_failed }}</p>
      <div v-else class="image-editor__picker-body">
        <section v-for="group in groups" :key="group.type" :data-editor-gallery-group="group.type">
          <h4 class="image-editor__picker-title">{{ messages['editor_gallery_' + group.type] }}</h4>
          <p v-if="!group.images.length" class="image-editor__hint">{{ messages.editor_gallery_empty }}</p>
          <ul v-else class="image-editor__picker-grid">
            <li v-for="image in group.images" :key="image.name">
              <button
                type="button"
                class="image-editor__picker-image"
                data-editor-gallery-image
                :data-editor-gallery-name="image.name"
                :title="image.label"
                @click="$emit('pick', image)"
              >
                <img :src="image.thumbnailUrl" :alt="image.label" loading="lazy" />
                <span class="image-editor__picker-label">{{ image.label }}</span>
              </button>
            </li>
          </ul>
        </section>
      </div>
    </div>
  </div>
`;
