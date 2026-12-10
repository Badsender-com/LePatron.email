'use strict';

const { createSession } = require('../../../image-editor/session');
const { createCanvas } = require('../../../image-editor/canvas');
const template = require('./editor.template.js');

// The zoom steps, in percent. 100 is the whole image in the room there is.
const ZOOM_STEPS = [25, 50, 75, 100, 125, 150, 200, 300, 400];

/**
 * The image editor (ADR 0033). It knows nothing of the upload: it is given an
 * image and tells what happened, through two events.
 *   - `save` with the File that replaces the one the user picked;
 *   - `close` when the user leaves without saving.
 * What is being edited lives in the session (image-editor/session.js), what is
 * drawn in the canvas (image-editor/canvas.js); this component is the screen
 * that drives both.
 */
module.exports = {
  template,
  props: {
    // the loaded image to edit
    image: { type: HTMLImageElement, required: true },
    // { name, type } of the file the image comes from
    file: { type: Object, required: true },
    // the translated strings, as the upload widget carries them
    messages: { type: Object, required: true },
  },
  data: () => ({
    zoom: 100,
    saving: false,
    failed: false,
  }),
  computed: {
    canZoomIn() {
      return this.zoom < ZOOM_STEPS[ZOOM_STEPS.length - 1];
    },
    canZoomOut() {
      return this.zoom > ZOOM_STEPS[0];
    },
  },
  created() {
    // Not in `data`: nothing in the markup reads them, and Vue would walk them
    this.session = createSession({
      width: this.image.naturalWidth,
      height: this.image.naturalHeight,
      mimeType: this.file.type,
      label: this.file.name,
    });
    this.canvas = null;
  },
  mounted() {
    this.canvas = createCanvas({
      container: this.$refs.canvas,
      image: this.image,
    });
    window.addEventListener('resize', this.onResize);
  },
  beforeDestroy() {
    window.removeEventListener('resize', this.onResize);
    if (this.canvas) this.canvas.destroy();
  },
  methods: {
    setZoom(percent) {
      this.zoom = percent;
      this.canvas.setZoom(percent / 100);
    },
    zoomIn() {
      const next = ZOOM_STEPS.find((step) => step > this.zoom);
      if (next) this.setZoom(next);
    },
    zoomOut() {
      const previous = [...ZOOM_STEPS].reverse().find((step) => step < this.zoom);
      if (previous) this.setZoom(previous);
    },
    onWheel(event) {
      if (event.deltaY < 0) this.zoomIn();
      else if (event.deltaY > 0) this.zoomOut();
    },
    onResize() {
      if (this.canvas) this.canvas.resize();
    },
    save() {
      if (this.saving) return;
      this.saving = true;
      this.failed = false;
      const output = this.session.output();
      this.canvas
        .toBlob(output)
        .then((blob) => {
          this.$emit(
            'save',
            new File([blob], output.label, { type: output.mimeType })
          );
        })
        .catch((error) => {
          console.error('[image editor] could not save the image', error);
          this.saving = false;
          this.failed = true;
        });
    },
    close() {
      this.$emit('close');
    },
  },
};
