'use strict';

// The keyboard of the image editor, and where the focus is (ADR 0033): a mixin
// for the editor, whose `this` it runs on. The editor is a dialog: the focus is
// put in it when it opens, kept in it while it is open, and given back to what
// opened it when it closes. Escape leaves it, asking first when something would
// be lost. And what can be done to a layer or to a crop with the mouse can be
// done with the arrows.

// A key typed into a field is that field's, not an undo of the image
const TYPING_IN = 'input, textarea, select, [contenteditable]';
const ARROWS = {
  ArrowLeft: [-1, 0],
  ArrowRight: [1, 0],
  ArrowUp: [0, -1],
  ArrowDown: [0, 1],
};
// a press of an arrow, and one with Shift
const STEP = 1;
const BIG_STEP = 10;
// the keys that take a layer away: a laptop has Backspace where Delete is
const REMOVES = ['Delete', 'Backspace'];

// How far Shift takes a number field: 10, or ten of its own steps when 10 is
// more than the field can hold from end to end (a line height goes from 0.8 to
// 3 by 0.1, and 10 would throw it from one end to the other)
function bigStepOf(field) {
  const step = Number(field.step) || 1;
  const span = Number(field.max) - Number(field.min);
  const narrow = field.min !== '' && field.max !== '' && span < BIG_STEP;
  return narrow ? step * BIG_STEP : BIG_STEP;
}

// without the 0.30000000000000004 of a sum of decimals
const tidy = (value) => Math.round(value * 1000) / 1000;
const FOCUSABLE =
  'button, input, select, textarea, a[href], [tabindex]:not([tabindex="-1"])';
// the colour picker is not inside the dialog, and has its own keys
const OWN_KEYS = '.easylogic-colorpicker';

const shown = (element) => {
  const style = window.getComputedStyle(element);
  return style.display !== 'none' && style.visibility !== 'hidden';
};

module.exports = {
  created() {
    // what opened the editor, to give the focus back to
    this.opener = document.activeElement;
  },
  mounted() {
    // so that a screen reader reads the dialog, and Tab starts from inside it
    this.$el.focus();
  },
  watch: {
    // The question takes the focus when it is asked, and gives it back to the
    // dialog when it is answered, so that the keyboard is never nowhere
    confirmingDiscard(asked) {
      this.$nextTick(() => {
        const target = asked
          ? this.focusables(this.topDialog())[0]
          : this.$el.querySelector('[data-editor-close]') || this.$el;
        if (target) target.focus();
      });
    },
  },
  beforeDestroy() {
    const { opener } = this;
    if (opener && opener !== document.body && document.contains(opener)) {
      opener.focus();
    }
  },
  methods: {
    // The dialog that is on top: a question, the gallery, or the editor
    topDialog() {
      return (
        this.$el.querySelector('[role="alertdialog"], [data-editor-gallery]') ||
        this.$el
      );
    },

    focusables(root) {
      return Array.from(root.querySelectorAll(FOCUSABLE)).filter(
        (element) => !element.disabled && !element.hidden && shown(element)
      );
    },

    // Tab does not leave the dialog: past the last control it goes to the first,
    // before the first to the last, and a focus that is outside is brought in
    trapFocus(event) {
      const active = document.activeElement;
      if (active && active.closest && active.closest(OWN_KEYS)) return;
      const root = this.topDialog();
      const controls = this.focusables(root);
      if (!controls.length) {
        event.preventDefault();
        root.focus();
        return;
      }
      const first = controls[0];
      const last = controls[controls.length - 1];
      if (!root.contains(active)) {
        event.preventDefault();
        first.focus();
      } else if (event.shiftKey && (active === first || active === root)) {
        event.preventDefault();
        last.focus();
      } else if (!event.shiftKey && active === last) {
        event.preventDefault();
        first.focus();
      }
    },

    // Escape closes what is on top: the gallery, the question, or the editor
    onEscape(event) {
      const active = document.activeElement;
      // the colour picker closes itself
      if (active && active.closest && active.closest(OWN_KEYS)) return;
      event.preventDefault();
      if (this.pickingFromGallery) this.closeGallery();
      else if (this.confirmingDiscard) this.keepEditing();
      else this.close();
    },

    // The arrows move what is selected, by a pixel, or ten with Shift; with Alt
    // they make it larger or smaller. On a crop it is the selection that moves.
    nudge(event) {
      const [dx, dy] = ARROWS[event.key];
      const step = event.shiftKey ? BIG_STEP : STEP;
      const { crop } = this;
      if (this.tool === 'crop' && crop) {
        event.preventDefault();
        this.session.setCropRect(
          event.altKey
            ? { ...crop, width: crop.width + dx * step, height: crop.height + dy * step }
            : { ...crop, x: crop.x + dx * step, y: crop.y + dy * step }
        );
        this.sync();
        return;
      }
      const layer = this.selectedLayer;
      if (!layer) return;
      event.preventDefault();
      // several picked move together, as one step
      if (this.alsoSelected.length && !event.altKey) {
        this.session.moveLayersBy(this.selection, dx * step, dy * step, {
          live: true,
        });
        this.sync();
        return;
      }
      const box = event.altKey
        ? this.grownBox(layer, dx * step, dy * step)
        : { x: layer.x + dx * step, y: layer.y + dy * step };
      // a run of arrows is one step of the history
      this.session.setLayerBox(layer.id, box, { live: true });
      this.sync();
    },

    // A text has a width, from which it wraps; the rest has both sides
    grownBox(layer, dw, dh) {
      if (layer.type !== 'text') {
        return { width: layer.width + dw, height: layer.height + dh };
      }
      const measured = this.canvas && this.canvas.measured()[layer.id];
      const width = layer.width != null ? layer.width : measured && measured.width;
      return width ? { width: width + dw } : {};
    },

    // The arrows of a number field, clicked with Shift held, go by 10: the field
    // is told where it started when the pointer goes down on it, and what the
    // browser made of one step is made ten when the value changes without a
    // key typed (a spinner, which has no `inputType`)
    onNumberMouseDown(event) {
      const field = event.target;
      this.numberStart =
        field && field.tagName === 'INPUT' && field.type === 'number' && this.$el.contains(field)
          ? { field, value: Number(field.value) || 0, shift: event.shiftKey }
          : null;
    },
    onNumberInput(event) {
      const start = this.numberStart;
      const field = event.target;
      if (!start || start.field !== field) return;
      // Firefox gives a spinner's step the type of a replacement; typing is another
      const typed = event.inputType && event.inputType !== 'insertReplacementText';
      if (typed || !start.shift) {
        start.value = Number(field.value) || 0;
        return;
      }
      const delta = Number(field.value) - start.value;
      if (!delta) return;
      const min = field.min === '' ? -Infinity : Number(field.min);
      const max = field.max === '' ? Infinity : Number(field.max);
      start.value = tidy(
        Math.min(Math.max(start.value + Math.sign(delta) * bigStepOf(field), min), max)
      );
      field.value = String(start.value);
    },

    // Moves the value of a number field by 10 and commits it, as when it is left
    stepByTen(event) {
      const field = event.target;
      if (
        !event.shiftKey ||
        !['ArrowUp', 'ArrowDown'].includes(event.key) ||
        !field ||
        field.tagName !== 'INPUT' ||
        field.type !== 'number' ||
        // the fields of the editor only: the colour picker has its own
        !this.$el.contains(field)
      ) {
        return false;
      }
      event.preventDefault();
      const direction = event.key === 'ArrowUp' ? 1 : -1;
      const min = field.min === '' ? -Infinity : Number(field.min);
      const max = field.max === '' ? Infinity : Number(field.max);
      const value = Number(field.value) || 0;
      field.value = String(
        tidy(Math.min(Math.max(value + direction * bigStepOf(field), min), max))
      );
      field.dispatchEvent(new Event('change', { bubbles: true }));
      return true;
    },

    // A run of arrows is one step of the history, and it ends with the key: the
    // next run, on the same layer or not, is a step of its own
    onKeyup(event) {
      if (ARROWS[event.key]) this.session.endGesture();
    },

    onKeydown(event) {
      if (event.defaultPrevented) return;
      if (event.key === 'Tab') {
        this.trapFocus(event);
        return;
      }
      if (event.key === 'Escape') {
        this.onEscape(event);
        return;
      }
      // In a number field, Shift with the up and down arrows goes by 10, as it
      // does on the canvas: the radius of a corner, a size, an angle
      if (this.stepByTen(event)) return;
      if (event.target && event.target.closest && event.target.closest(TYPING_IN)) {
        return;
      }
      if (ARROWS[event.key]) {
        this.nudge(event);
        return;
      }
      // Delete takes away what is selected, as one step; Backspace too, which
      // is the key a laptop has in its place
      if (REMOVES.includes(event.key) && this.selectedId) {
        event.preventDefault();
        this.session.removeLayers([...this.selection]);
        this.sync();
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
  },
};
