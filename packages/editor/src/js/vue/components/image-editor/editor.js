'use strict';

const { createSession } = require('../../../image-editor/session');
const { createCanvas } = require('../../../image-editor/canvas');
const template = require('./editor.template.js');
const cropActions = require('./crop-actions');
const layerActions = require('./layer-actions');
const ToolDock = require('./dock');
const LayersPanel = require('./layers-panel');
const TextOptions = require('./text-options');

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
  components: { ToolDock, LayersPanel, TextOptions },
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
    // the size of the saved image, and what the user should know about it
    size: { width: 0, height: 0 },
    ratioLocked: true,
    warnings: [],
    // the crop being drawn, or null
    crop: null,
    // the layers, from the back to the front, and the one selected, if any
    layers: [],
    selectedId: null,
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
    selectedLayer() {
      return this.layers.find((layer) => layer.id === this.selectedId) || null;
    },
    // the first warning worth showing, in the user's language
    warningText() {
      const texts = {
        'size-capped': this.messages.editor_resize_capped,
        'enlarging-past-original': this.messages.editor_resize_enlarging,
      };
      const code = this.warnings.find((warning) => texts[warning]);
      return code ? texts[code] : '';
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
      // the selection of a crop was dragged, on the canvas
      onCrop: this.onCrop,
      // a handle of the resize was dragged: as it goes, and when it is let go
      onResize: this.onResizeDrag,
      onResizeEnd: this.onResizeEnd,
      // a layer was picked, or let go of, moved or given a width, on the canvas
      onSelect: (id) => (id ? this.selectLayer(id) : this.unselectLayer()),
      onLayerBox: this.onLayerBox,
      // a font has come: the texts are drawn again, in their own size
      onFontsLoaded: () => this.session.setMeasured(this.canvas.measured()),
    });
    this.sync();
    document.addEventListener('keydown', this.onKeydown);
  },
  beforeDestroy() {
    document.removeEventListener('keydown', this.onKeydown);
    if (this.canvas) this.canvas.destroy();
  },
  methods: {
    ...cropActions,
    ...layerActions,

    // Reads the session again, and has the canvas draw what it says
    sync() {
      this.canUndo = this.session.canUndo();
      this.canRedo = this.session.canRedo();
      this.dirty = this.session.isDirty();
      this.ratioLocked = this.session.isRatioLocked();
      this.warnings = this.session.warnings();
      const state = this.session.state();
      this.size = { width: state.width, height: state.height };
      this.crop = state.crop;
      this.layers = state.layers;
      // an undo can take the layer selected away
      if (!state.layers.some((layer) => layer.id === this.selectedId)) {
        this.selectedId = null;
      }
      // an undo can take the selection away from under the crop tool
      if (this.tool === 'crop' && !state.crop) this.tool = null;
      if (this.canvas) {
        this.canvas.render(state, this.selectedId);
        // what the texts came out as, for the session to follow them
        this.session.setMeasured(this.canvas.measured());
      }
      this.writeSizeFields();
      this.syncResizeMode();
    },

    // The canvas shows handles on the image while the resize tool is open, and
    // which ones depends on whether the ratio is kept
    syncResizeMode() {
      if (!this.canvas) return;
      this.canvas.setResizeMode({
        active: this.tool === 'resize',
        locked: this.ratioLocked,
      });
    },

    // The fields are written by hand as well as bound: a value typed and then
    // refused or cut (past the ceiling) leaves the size as it was, so nothing
    // would change for Vue to render, and the field would keep what was typed.
    writeSizeFields() {
      this.$nextTick(() => {
        const { sizeWidth, sizeHeight, cropWidth, cropHeight } = this.$refs;
        if (sizeWidth) sizeWidth.value = this.size.width;
        if (sizeHeight) sizeHeight.value = this.size.height;
        if (cropWidth && this.crop) cropWidth.value = this.crop.width;
        if (cropHeight && this.crop) cropHeight.value = this.crop.height;
      });
    },

    // Choosing the crop starts a selection; leaving it for another tool, or
    // for none, drops it
    chooseTool(tool) {
      const next = this.tool === tool ? null : tool;
      if (this.tool === 'crop' && next !== 'crop') this.session.cancelCrop();
      this.tool = next;
      if (next === 'crop') this.session.startCrop({ ratio: 'free' });
      this.sync();
    },

    // A size typed in one of the fields, committed when it is left. Something
    // that is not a number puts the field back to the size there is.
    resizeTo(side, event) {
      const typed = event.target.value.trim();
      const value = Number(typed);
      if (typed === '' || !Number.isFinite(value)) {
        this.writeSizeFields();
        return;
      }
      this.session.resize({ [side]: value });
      this.sync();
    },
    toggleRatio() {
      this.session.setRatioLocked(!this.session.isRatioLocked());
      this.ratioLocked = this.session.isRatioLocked();
      this.syncResizeMode();
    },
    // A handle being dragged: the fields follow, and nothing is done to the
    // image, or to the history, until it is let go
    onResizeDrag(size) {
      this.size = {
        width: Math.round(size.width),
        height: Math.round(size.height),
      };
      this.writeSizeFields();
    },
    onResizeEnd(size) {
      this.session.resize({ width: size.width, height: size.height });
      this.sync();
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
      if (event.target && event.target.closest && event.target.closest(TYPING_IN)) {
        return;
      }
      // Delete takes away the layer that is selected
      if (event.key === 'Delete' && this.selectedId) {
        this.removeLayer(this.selectedId);
        return;
      }
      if (!(event.ctrlKey || event.metaKey)) return;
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
      // What is framed is what is saved: a crop still pending is applied
      if (this.crop) this.applyCrop();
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
