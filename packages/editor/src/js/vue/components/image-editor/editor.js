'use strict';

const { createSession } = require('../../../image-editor/session');
const { createCanvas } = require('../../../image-editor/canvas');
const template = require('./editor.template.js');
const cropActions = require('./crop-actions');
const layerActions = require('./layer-actions');
const imageActions = require('./image-actions');
const shapeActions = require('./shape-actions');
const ShapeOptions = require('./shape-options');
const resizeActions = require('./resize-actions');
const zoomActions = require('./zoom-actions');
const ImageOptions = require('./image-options');
const TransformOptions = require('./transform-options');
const CropOptions = require('./crop-options');
const CornersOptions = require('./corners-options');
const cornerActions = require('./corner-actions');
const BackgroundOptions = require('./background-options');
const backgroundActions = require('./background-actions');
const ShadowOptions = require('./shadow-options');
const shadowActions = require('./shadow-actions');
const selectedLayers = require('./selected-layers');
const derivedState = require('./derived-state');
const angleActions = require('./angle-actions');
const AngleControl = require('./angle-control');
const GalleryPicker = require('./gallery-picker');
const ToolDock = require('./dock');
const LayersPanel = require('./layers-panel');
const TextOptions = require('./text-options');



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
  components: { ToolDock, LayersPanel, TextOptions, ImageOptions, ShapeOptions, TransformOptions, CropOptions, CornersOptions, BackgroundOptions, ShadowOptions, AngleControl, GalleryPicker },
  props: {
    // the loaded image to edit
    image: { type: HTMLImageElement, required: true },
    // { name, type } of the file the image comes from
    file: { type: Object, required: true },
    // the translated strings, as the upload widget carries them
    messages: { type: Object, required: true },
    // where other pictures can be taken from besides the computer, or none
    // (ext/editor-image-sources.js)
    imageSources: { type: Object, default: null },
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
    // the shadow of the base image, or none
    baseShadow: null,
    // the colour behind the image, or none
    background: null,
    // the angle the base image is turned by
    tilt: 0,
    // the corners of the base image
    baseCorners: { topLeft: 0, topRight: 0, bottomRight: 0, bottomLeft: 0 },
    // the image tool: whether the gallery can be picked from, whether the
    // gallery is open, a picture being read, and what went wrong with the last
    canPick: false,
    pickingFromGallery: false,
    readingImage: false,
    imageError: '',
    // whether the copy will be a PNG, though the image is not: it needs transparency
    changedType: false,
    confirmingDiscard: false,
    saving: false,
    failed: false,
  }),
  computed: {
    ...derivedState,
    ...selectedLayers,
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
    // numbers the pictures taken from the computer
    this.fileCount = 0;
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
      // the handle that turns the image was dragged, and let go
      onTilt: this.tiltLive,
      onTiltEnd: this.tiltTo,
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
    ...imageActions,
    ...shapeActions,
    ...cornerActions,
    ...backgroundActions,
    ...shadowActions,
    ...angleActions,
    ...resizeActions,
    ...zoomActions,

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
      this.baseCorners = state.base.corners;
      this.tilt = state.tilt;
      this.background = state.background;
      this.baseShadow = state.base.shadow;
      this.changedType = this.session.output().changedForTransparency;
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
      // and the one that turns it, with the transform tool
      this.canvas.setTiltMode(this.tool === 'transform');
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
        const { sizeWidth, sizeHeight, cropOptions } = this.$refs;
        const { cropWidth, cropHeight } = cropOptions ? cropOptions.$refs : {};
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
      if (next === 'image') {
        this.imageError = '';
        // read when the tool opens: the user can arrive after the editor does
        this.canPick = Boolean(this.imageSources && this.imageSources.canPick());
      }
      if (next === 'crop') this.session.startCrop({ ratio: 'free' });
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
