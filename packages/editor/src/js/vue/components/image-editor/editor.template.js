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
    tabindex="-1"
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
          <p v-if="changedType" class="image-editor__notice" role="status" data-editor-png-notice :title="messages.editor_saved_as_png">{{ messages.editor_saved_as_png }}</p>
          <p v-if="failed" class="image-editor__error" role="alert">{{ messages.generic }}</p>
          <button
            type="button"
            class="image-editor__save"
            data-editor-save
            :title="messages.upload"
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

      <div class="image-editor__strip" data-editor-strip>
        <label class="image-editor__check">
          <input
            type="checkbox"
            data-editor-open-on-upload
            :checked="opensOnUpload"
            @change="toggleOpensOnUpload"
          />
          {{ messages.editor_open_on_upload }}
        </label>
        <button
          v-if="fresh"
          type="button"
          class="image-editor__link"
          data-editor-send-as-is
          @click="sendAsIs"
        >{{ messages.editor_send_as_is }}</button>
      </div>

      <div class="image-editor__workspace">
        <div
          class="image-editor__canvas"
          ref="canvas"
          tabindex="0"
          role="application"
          :aria-label="messages.editor_canvas"
          aria-describedby="image-editor-keys"
          @wheel.prevent="onWheel"
        ></div>
        <p id="image-editor-keys" class="image-editor__sr-only">{{ messages.editor_keys_hint }}</p>
        <layers-panel
          v-if="layers.length"
          :layers="layers"
          :selected-id="selectedId"
          :selected-ids="selection"
          :selected="selectedLayer"
          :messages="messages"
          @select="pickLayer"
          @toggle="toggleLayer"
          @move="moveLayer"
          @align="alignSelection"
          @distribute="distributeSelection"
          @move-to="moveLayerTo"
          @lock="toggleLock"
          @duplicate="duplicateLayer"
          @name="nameLayer"
          @opacity="setOpacity"
          @remove="removeLayer"
          @rotate="rotateLayer"
        />
      </div>

      <crop-options
        v-if="tool === 'crop' && crop"
        ref="cropOptions"
        :crop="crop"
        :ratios="session.cropRatios()"
        :messages="messages"
        @ratio="chooseRatio"
        @custom-ratio="customRatio"
        @orientation="toggleOrientation"
        @size="cropSizeTo"
        @apply="applyCrop"
        @cancel="cancelCrop"
      />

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
        <div class="image-editor__ratios" role="group" :aria-label="messages.editor_resize_presets">
          <button
            v-for="width in presetWidths"
            :key="width"
            type="button"
            class="image-editor__ratio"
            :data-editor-resize-preset="width"
            @click="resizeToPreset(width)"
          >{{ width }} px</button>
        </div>
        <p v-if="warningText" class="image-editor__warning" data-editor-resize-warning role="status">{{ warningText }}</p>
      </div>

      <transform-options
        v-if="tool === 'transform'"
        :tilt="tilt"
        :messages="messages"
        @tilt="tiltTo"
        @rotate="rotate"
        @mirror="mirror"
      />

      <text-options
        v-if="tool === 'text'"
        :layer="selectedText"
        :messages="messages"
        @add="addText"
        @text="setLayerText"
        @box="fitTextBox"
        @style="setTextStyle"
        @stroke="setStroke"
      />

      <shape-options
        v-if="tool === 'shape'"
        :layer="selectedShape"
        :messages="messages"
        @add="addShape"
        @style="setShapeStyle"
        @stroke="setStroke"
      />

      <adjust-options
        v-if="tool === 'adjust'"
        :adjustments="adjustments"
        :messages="messages"
        @adjust="setAdjustments"
        @reset="resetAdjustments"
      />

      <shadow-options
        v-if="tool === 'shadow'"
        :base="baseShadow"
        :layer="selectedLayer"
        :messages="messages"
        @shadow="setShadow"
      />

      <background-options
        v-if="tool === 'background'"
        :background="background"
        :messages="messages"
        @style="setBackground"
      />

      <corners-options
        v-if="tool === 'corners'"
        :base="baseCorners"
        :base-size="size"
        :layer="selectedRounded"
        :messages="messages"
        @corners="setCorners"
      />

      <image-options
        v-if="tool === 'image'"
        :can-pick="canPick"
        :busy="readingImage"
        :error="imageError"
        :messages="messages"
        @file="addImageFromFile"
        @gallery="openGallery"
      />

      <tool-dock :tool="tool" :messages="messages" @choose="chooseTool" />
    </div>

    <gallery-picker
      v-if="pickingFromGallery"
      :sources="imageSources"
      :messages="messages"
      @pick="addImageFromGallery"
      @close="closeGallery"
    />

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
