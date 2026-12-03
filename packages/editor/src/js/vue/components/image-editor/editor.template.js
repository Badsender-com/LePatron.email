'use strict';

/**
 * Markup of the image editor, kept out of the component so neither file grows
 * past what is comfortable to read — same split as the gallery panel.
 *
 * Bare Vue with an inline string template: the editor's build compiles no
 * `.vue` files (see AGENTS.md, packages/editor). The `data-editor-*`
 * attributes are what the tests, and the other tickets of the epic, hook on.
 */

module.exports = `
  <aside
    class="image-editor"
    role="dialog"
    aria-modal="true"
    :aria-label="messages.editor_title"
  >
    <div class="image-editor__layout">
      <header class="image-editor__bar">
        <h2 class="image-editor__title">{{ messages.editor_title }}</h2>

        <div class="image-editor__zoom">
          <button
            type="button"
            class="image-editor__icon-button"
            data-editor-zoom-out
            :title="messages.editor_zoomout"
            :aria-label="messages.editor_zoomout"
            :disabled="!canZoomOut"
            @click="zoomOut"
          >
            <span class="lucide lucide-minus" aria-hidden="true"></span>
          </button>
          <span class="image-editor__zoom-value" data-editor-zoom-value>{{ zoom }} %</span>
          <button
            type="button"
            class="image-editor__icon-button"
            data-editor-zoom-in
            :title="messages.editor_zoomin"
            :aria-label="messages.editor_zoomin"
            :disabled="!canZoomIn"
            @click="zoomIn"
          >
            <span class="lucide lucide-plus" aria-hidden="true"></span>
          </button>
        </div>

        <div class="image-editor__actions">
          <p v-if="failed" class="image-editor__error" role="alert">{{ messages.generic }}</p>
          <button
            type="button"
            class="image-editor__save"
            data-editor-save
            :disabled="saving"
            @click="save"
          >{{ messages.upload }}</button>
          <button
            type="button"
            class="image-editor__icon-button"
            data-editor-close
            :title="messages.editor_close"
            :aria-label="messages.editor_close"
            @click="close"
          >
            <span class="lucide lucide-x" aria-hidden="true"></span>
          </button>
        </div>
      </header>

      <div class="image-editor__canvas" ref="canvas" @wheel.prevent="onWheel"></div>
    </div>
  </aside>
`;
