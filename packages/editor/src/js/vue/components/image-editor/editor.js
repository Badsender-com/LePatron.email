'use strict';

const { createSession } = require('../../../image-editor/session');
const { createCanvas } = require('../../../image-editor/canvas');
const template = require('./editor.template.js');

// The zoom steps, in percent. 100 is the whole image in the room there is.
const ZOOM_STEPS = [25, 50, 75, 100, 125, 150, 200, 300, 400];

// A key typed into a field is that field's, not an undo of the image
const TYPING_IN = 'input, textarea, select, [contenteditable]';

/**
 * The image editor (ADR 0033). It knows nothing of the upload: it is given an
 * image and tells what happened, through two events.
 *   - `save` with the File that replaces the one the user picked;
 *   - `close` when the user leaves without saving.
 * What is being edited lives in the session (image-editor/session.js), what is
 * drawn in the canvas (image-editor/canvas.js); this component is the screen
 * that drives both. After every action it reads the session again and has the
 * canvas draw what it says.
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
    // the tool whose options are shown, or null
    tool: null,
    canUndo: false,
    canRedo: false,
    dirty: false,
    confirmingDiscard: false,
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
    this.sync();
    document.addEventListener('keydown', this.onKeydown);
  },
  beforeDestroy() {
    document.removeEventListener('keydown', this.onKeydown);
    if (this.canvas) this.canvas.destroy();
  },
  methods: {
    // Reads the session again, and has the canvas draw what it says
    sync() {
      this.canUndo = this.session.canUndo();
      this.canRedo = this.session.canRedo();
      this.dirty = this.session.isDirty();
      if (this.canvas) this.canvas.render(this.session.state());
    },

    chooseTool(tool) {
      this.tool = this.tool === tool ? null : tool;
    },

    rotate(degrees) {
      this.session.rotate(degrees);
      this.sync();
    },
    mirror(axis) {
      this.session.mirror(axis);
      this.sync();
    },
    reset() {
      this.session.reset();
      this.sync();
    },
    undo() {
      this.session.undo();
      this.sync();
    },
    redo() {
      this.session.redo();
      this.sync();
    },

    onKeydown(event) {
      if (!(event.ctrlKey || event.metaKey)) return;
      if (event.target && event.target.closest && event.target.closest(TYPING_IN)) {
        return;
      }
      const key = event.key.toLowerCase();
      if (key === 'z') {
        event.preventDefault();
        if (event.shiftKey) this.redo();
        else this.undo();
      } else if (key === 'y') {
        event.preventDefault();
        this.redo();
      }
    },

    setZoom(percent) {
      this.zoom = percent;
      this.canvas.setZoom(percent / 100);
    },
    zoomIn() {
      const next = ZOOM_STEPS.find((step) => step > this.zoom);
      if (next) this.setZoom(next);
    },
    zoomOut() {
      const previous = [...ZOOM_STEPS]
        .reverse()
        .find((step) => step < this.zoom);
      if (previous) this.setZoom(previous);
    },
    onWheel(event) {
      if (event.deltaY < 0) this.zoomIn();
      else if (event.deltaY > 0) this.zoomOut();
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

    // Leaving with something to lose is asked first; leaving with nothing is not
    close() {
      if (this.dirty) this.confirmingDiscard = true;
      else this.$emit('close');
    },
    keepEditing() {
      this.confirmingDiscard = false;
    },
    discard() {
      this.$emit('close');
    },
  },
};
