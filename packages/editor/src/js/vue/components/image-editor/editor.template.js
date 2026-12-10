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

        <div class="image-editor__history" role="group">
          <button
            type="button"
            class="image-editor__icon-button"
            data-editor-undo
            :title="messages.editor_undo"
            :aria-label="messages.editor_undo"
            :disabled="!canUndo"
            @click="undo"
          >
            <span class="lucide lucide-undo" aria-hidden="true"></span>
          </button>
          <button
            type="button"
            class="image-editor__icon-button"
            data-editor-redo
            :title="messages.editor_redo"
            :aria-label="messages.editor_redo"
            :disabled="!canRedo"
            @click="redo"
          >
            <span class="lucide lucide-redo" aria-hidden="true"></span>
          </button>
          <button
            type="button"
            class="image-editor__icon-button"
            data-editor-reset
            :title="messages.reset_editor"
            :aria-label="messages.reset_editor"
            :disabled="!dirty"
            @click="reset"
          >
            <span class="lucide lucide-history" aria-hidden="true"></span>
          </button>
        </div>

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

      <div
        v-if="tool === 'crop' && crop"
        class="image-editor__options"
        data-editor-options
        role="group"
        :aria-label="messages.editor_tool_crop"
      >
        <div class="image-editor__ratios" role="group" :aria-label="messages.editor_crop_ratio">
          <button
            v-for="ratio in session.cropRatios()"
            :key="ratio"
            type="button"
            class="image-editor__ratio"
            :data-editor-crop-ratio="ratio"
            :aria-pressed="crop.ratio === ratio ? 'true' : 'false'"
            @click="chooseRatio(ratio)"
          >{{ ratioLabel(ratio) }}</button>
        </div>
        <button
          type="button"
          class="image-editor__ratio"
          data-editor-crop-orientation
          :aria-pressed="crop.orientation === 'portrait' && crop.ratio !== 'free' && crop.ratio !== '1:1' ? 'true' : 'false'"
          :disabled="crop.ratio === 'free' || crop.ratio === '1:1'"
          :title="crop.ratio === 'free' || crop.ratio === '1:1' ? messages.editor_crop_portrait_unavailable : ''"
          @click="toggleOrientation"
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
            @change="cropSizeTo('width', $event)"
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
            @change="cropSizeTo('height', $event)"
          />
        </label>
        <button type="button" class="image-editor__secondary" data-editor-crop-cancel @click="cancelCrop">{{ messages.editor_crop_cancel }}</button>
        <button type="button" class="image-editor__save" data-editor-crop-apply @click="applyCrop">{{ messages.editor_crop_apply }}</button>
      </div>

      <div
        v-if="tool === 'resize'"
        class="image-editor__options"
        data-editor-options
        role="group"
        :aria-label="messages.editor_tool_resize"
      >
        <label class="image-editor__field">
          <span class="image-editor__field-label">{{ messages.input_width }}</span>
          <input
            ref="sizeWidth"
            type="number"
            min="1"
            max="4000"
            step="1"
            inputmode="numeric"
            class="image-editor__input"
            data-editor-resize-width
            :value="size.width"
            @change="resizeTo('width', $event)"
          />
        </label>
        <button
          type="button"
          class="image-editor__icon-button"
          data-editor-ratio-lock
          :aria-pressed="ratioLocked ? 'true' : 'false'"
          :title="messages.editor_keep_ratio"
          :aria-label="messages.editor_keep_ratio"
          @click="toggleRatio"
        >
          <span class="lucide" :class="ratioLocked ? 'lucide-link' : 'lucide-link-2-off'" aria-hidden="true"></span>
        </button>
        <label class="image-editor__field">
          <span class="image-editor__field-label">{{ messages.input_height }}</span>
          <input
            ref="sizeHeight"
            type="number"
            min="1"
            max="4000"
            step="1"
            inputmode="numeric"
            class="image-editor__input"
            data-editor-resize-height
            :value="size.height"
            @change="resizeTo('height', $event)"
          />
        </label>
        <p v-if="warningText" class="image-editor__warning" data-editor-resize-warning role="status">{{ warningText }}</p>
      </div>

      <div
        v-if="tool === 'transform'"
        class="image-editor__options"
        data-editor-options
        role="toolbar"
        :aria-label="messages.editor_tool_transform"
      >
        <button type="button" class="image-editor__option" data-editor-rotate-left @click="rotate(-90)">
          <span class="lucide lucide-rotate-ccw" aria-hidden="true"></span>
          <span class="image-editor__option-label">{{ messages.rotate_left }}</span>
        </button>
        <button type="button" class="image-editor__option" data-editor-rotate-right @click="rotate(90)">
          <span class="lucide lucide-rotate-cw" aria-hidden="true"></span>
          <span class="image-editor__option-label">{{ messages.rotate_right }}</span>
        </button>
        <button type="button" class="image-editor__option" data-editor-mirror-horizontal @click="mirror('x')">
          <span class="lucide lucide-flip-horizontal-2" aria-hidden="true"></span>
          <span class="image-editor__option-label">{{ messages.horizontal_mirror }}</span>
        </button>
        <button type="button" class="image-editor__option" data-editor-mirror-vertical @click="mirror('y')">
          <span class="lucide lucide-flip-vertical-2" aria-hidden="true"></span>
          <span class="image-editor__option-label">{{ messages.vertical_mirror }}</span>
        </button>
      </div>

      <nav class="image-editor__dock" role="toolbar" :aria-label="messages.editor_tools">
        <button
          type="button"
          class="image-editor__tool"
          data-editor-tool="crop"
          :aria-pressed="tool === 'crop' ? 'true' : 'false'"
          @click="chooseTool('crop')"
        >
          <span class="lucide lucide-crop" aria-hidden="true"></span>
          <span class="image-editor__tool-label">{{ messages.editor_tool_crop }}</span>
        </button>
        <button
          type="button"
          class="image-editor__tool"
          data-editor-tool="resize"
          :aria-pressed="tool === 'resize' ? 'true' : 'false'"
          @click="chooseTool('resize')"
        >
          <span class="lucide lucide-scaling" aria-hidden="true"></span>
          <span class="image-editor__tool-label">{{ messages.editor_tool_resize }}</span>
        </button>
        <button
          type="button"
          class="image-editor__tool"
          data-editor-tool="transform"
          :aria-pressed="tool === 'transform' ? 'true' : 'false'"
          @click="chooseTool('transform')"
        >
          <span class="lucide lucide-refresh-cw" aria-hidden="true"></span>
          <span class="image-editor__tool-label">{{ messages.editor_tool_transform }}</span>
        </button>
      </nav>
    </div>

    <div
      v-if="confirmingDiscard"
      class="image-editor__confirm"
      role="alertdialog"
      aria-modal="true"
      aria-labelledby="image-editor-discard-title"
    >
      <div class="image-editor__confirm-card">
        <p id="image-editor-discard-title" class="image-editor__confirm-title">{{ messages.editor_discard_title }}</p>
        <div class="image-editor__confirm-actions">
          <button type="button" class="image-editor__secondary" data-editor-keep @click="keepEditing">{{ messages.editor_keep }}</button>
          <button type="button" class="image-editor__danger" data-editor-discard @click="discard">{{ messages.editor_discard }}</button>
        </div>
      </div>
    </div>
  </aside>
`;
