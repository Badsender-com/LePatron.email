'use strict';

/**
 * Markup of the colour field, kept out of the component like the others.
 * The browser's own colour field is there for when there is no picker to open
 * (the company's colours could not be had): it is out of sight and out of the
 * tab order, and the swatch is the one control.
 */

module.exports = `
  <span class="image-editor__color">
    <button
      ref="swatch"
      :id="id"
      type="button"
      class="image-editor__swatch"
      :class="{ 'image-editor__swatch--empty': !color }"
      data-editor-color
      :style="swatchStyle"
      :title="name"
      :aria-label="name"
      :disabled="disabled"
      @click="open"
    ></button>
    <input
      ref="native"
      type="color"
      class="image-editor__color-native"
      data-editor-color-native
      tabindex="-1"
      aria-hidden="true"
      :value="nativeValue"
      @input="onNative"
    />
  </span>
`;
