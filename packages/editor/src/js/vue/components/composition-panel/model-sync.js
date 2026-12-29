'use strict';

const ko = require('knockout');
const {
  BLOCK_BUILDER_BLOCK,
} = require('../../../ext/synthetic-blocks/block-types.js');
const {
  validateBlockBuilderLength,
} = require('../../../ext/synthetic-blocks/validate.js');
const {
  generate,
  emptyState,
} = require('../../../../../../shared/block-builder/generate.js');
const {
  parseState,
  serialiseState,
} = require('../../../../../../shared/block-builder/state.js');
const {
  isWritableComposition,
} = require('../../../../../../shared/block-builder/composition.js');

// The composition and the block it is stored in, kept in step both ways.
//
//   - the panel changes the composition: its markup and its state are written
//     together, at once, as one step of the editor's undo;
//   - something else changes the block — an undo, the modal, a save that came
//     back: the composition is read again, the selection kept where it can be.
//
// A Vue 2 mixin. The component is expected to provide `vm`, and from
// selection.js `selection`, `rowById`, `locateElement`, `selectElement` and
// `selectColumn`.

// A run of changes to one field — typing, a colour being dragged — is one
// gesture, so one step: the undo keeps a hundred, each a copy of the model.
// It ends with another change, or once nothing moves for this long.
const GESTURE_PAUSE_MS = 1000;

const ModelSyncMixin = {
  data: () => ({
    hasBlock: false,
    state: emptyState(),
    // Markup with no composition behind it that can be read: composing
    // replaces it. And markup an older generator wrote: composing rebuilds it.
    // Said before the first change, as the modal does.
    replacesExistingMarkup: false,
    rebuildsMarkup: false,
    // Such a block was open: its texts keep their fields until it closes, or
    // the one being typed in would go at its first letter.
    typesInPanel: false,
    // 'rows' or 'size' when the last change could not be stored.
    refusal: null,
  }),

  computed: {
    serialised() {
      return serialiseState(this.state);
    },
  },

  watch: {
    serialised(next) {
      if (this.block && next !== this.stored) this.writeComposition(next);
    },
  },

  // Neither is data: Vue would walk Knockout's model to observe it.
  created() {
    this.block = null;
    this.stored = '';
    this.subscriptions = [];
    this.gesture = null;
    this.gestureTimer = null;
    this.nextGesture = null;
  },

  beforeDestroy() {
    this.releaseBlock();
  },

  methods: {
    /** @param {Object|null} block the block to compose, or none */
    openBlock(block) {
      const unwrapped = block ? ko.unwrap(block) : null;
      if (unwrapped === this.block) return;
      this.releaseBlock();
      this.block = unwrapped;
      this.hasBlock = Boolean(unwrapped);
      this.selectElement(null);
      if (!unwrapped) {
        this.state = emptyState();
        this.stored = this.serialised;
        return;
      }
      this.readBlock();
      this.subscriptions = [this.htmlOf(), this.stateOf()]
        .filter(ko.isObservable)
        .map((observable) => observable.subscribe(this.onModelChange));
      this.vm.openComposition(unwrapped);
    },

    releaseBlock() {
      this.endGesture();
      this.subscriptions.forEach((subscription) => subscription.dispose());
      this.subscriptions = [];
      if (this.block) {
        this.vm.openComposition(null);
        this.vm.openCompositionMarkup(null);
      }
      this.typesInPanel = false;
      this.block = null;
    },

    htmlOf() {
      return this.block[BLOCK_BUILDER_BLOCK.htmlProperty];
    },

    stateOf() {
      return this.block[BLOCK_BUILDER_BLOCK.stateProperty];
    },

    readBlock() {
      const html = ko.unwrap(this.htmlOf()) || '';
      const restored = parseState(ko.unwrap(this.stateOf()));
      this.state = restored || emptyState();
      // What the composition reads as, not what is stored: reading may tidy
      // it, and that alone is no reason to write.
      this.stored = this.serialised;
      this.refusal = null;
      this.replacesExistingMarkup = !restored && html !== '';
      this.rebuildsMarkup =
        Boolean(restored) && html !== generate(this.state);
      if (this.rebuildsMarkup) this.typesInPanel = true;
    },

    // The markup and the state change one after the other: read once, after.
    onModelChange() {
      if (this.writing || this.reading) return;
      this.reading = true;
      Promise.resolve().then(() => {
        this.reading = false;
        if (!this.block) return;
        this.endGesture();
        const kept = this.rememberSelection();
        this.readBlock();
        this.recallSelection(kept);
      });
    },

    rememberSelection() {
      const { selection } = this;
      if (!selection) return null;
      return {
        selection,
        rowIndex: this.state.rows.findIndex((row) => row.id === selection.id),
      };
    },

    // An element keeps its id once stored; the row of a flat block does not,
    // and is found again by its place.
    recallSelection(kept) {
      if (!kept) return;
      const { selection, rowIndex } = kept;
      if (selection.kind === 'element') {
        if (!this.locateElement(selection.id)) this.selectElement(null);
        return;
      }
      const row = this.rowById(selection.id) || this.state.rows[rowIndex];
      this.restoreSelection(row ? { ...selection, id: row.id } : null);
    },

    /**
     * Names the gesture the next change belongs to: a change with the same
     * name joins the step of the one before.
     *
     * @param {string|null} name null for a change that is a step of its own
     */
    nameGesture(name) {
      this.nextGesture = name;
    },

    writeComposition(serialised) {
      const html = generate(this.state);
      const name = this.nextGesture;
      this.nextGesture = null;
      if (!isWritableComposition(this.state)) {
        this.refusal = 'rows';
        return;
      }
      if (!validateBlockBuilderLength(html, serialised).valid) {
        this.refusal = 'size';
        return;
      }
      this.refusal = null;
      this.replacesExistingMarkup = false;
      this.rebuildsMarkup = false;
      this.stored = serialised;

      if (!name || name !== this.gesture) {
        this.endGesture();
        this.vm.startMultiple();
      }
      this.gesture = name;
      this.writing = true;
      try {
        this.htmlOf()(html);
        this.stateOf()(serialised);
      } finally {
        this.writing = false;
      }
      clearTimeout(this.gestureTimer);
      if (name) {
        this.gestureTimer = setTimeout(this.endGesture, GESTURE_PAUSE_MS);
      } else this.vm.stopMultiple();
    },

    endGesture() {
      clearTimeout(this.gestureTimer);
      if (this.gesture) this.vm.stopMultiple();
      this.gesture = null;
    },
  },
};

module.exports = { ModelSyncMixin, GESTURE_PAUSE_MS };
