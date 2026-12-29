const Vue = require('vue/dist/vue.common');
const { RichTextFieldComponent } = require('./rich-text-field');
// The editor's own colour field, with the company's colours (ADR 0033). Taken
// from the image editor where it lives, not moved: it is the same control.
const ColorField = require('../image-editor/color-field');
const { FIELDS, FIELD_GROUPS, fieldsOf } = require('./element-fields.js');

// The settings panel of the selected element.
//
// One declarative field list per element type rather than one component per
// type: the fields are all made of the same four controls, and a table is far
// easier to extend — adding a sixth element means adding a list there
// (element-fields.js), not a component.
//
// Values are free, as decided: roles resolved against the template theme come
// later, and they will replace a `type` here without touching the panel itself.

const ALIGNMENTS = [
  { value: 'left', labelKey: 'block-builder-align-left' },
  { value: 'center', labelKey: 'block-builder-align-center' },
  { value: 'right', labelKey: 'block-builder-align-right' },
];

// What an element shows while it is still blank, by type: the field it stands
// in for and the words. One table for both places it appears — the field's
// placeholder here, and the greyed text the preview renders in the element
// (see the generator's `starters` option) — so the two always agree.
//
// Never written into the element. A starter in the state would be exported as
// if the user had typed it, and a text deliberately emptied would get it back.
const STARTERS = Object.keys(FIELDS).reduce((starters, type) => {
  const field = FIELDS[type].find((candidate) => candidate.placeholderKey);
  if (field) starters[type] = { key: field.key, labelKey: field.placeholderKey };
  return starters;
}, {});

// Every key this panel reads from `labels`, so the modal can resolve them all
// without knowing the field tables.
const LABEL_KEYS = Array.from(
  new Set(
    [
      'block-builder-select-element',
      'block-builder-choose-image',
      'block-builder-change-image',
    ]
      .concat(
        ...Object.values(FIELDS).map((fields) => fields.map((f) => f.labelKey))
      )
      .concat(ALIGNMENTS.map((option) => option.labelKey))
      .concat(Object.values(STARTERS).map((starter) => starter.labelKey))
  )
);

// Fields whose control takes a <label for>: a plain <input>, or the swatch of
// a colour, a <button>.
const INPUT_TYPES = new Set(['text', 'color', 'number']);

const ElementSettingsComponent = Vue.component('ElementSettings', {
  components: { RichTextField: RichTextFieldComponent, ColorField },
  props: {
    element: { type: Object, default: null },
    // Translated by the modal, which holds the view-model, keyed by i18n key
    // (LABEL_KEYS). Passing the strings down keeps this component free of the
    // editor's i18n plumbing.
    labels: { type: Object, default: () => ({}) },
    // One group of fields (FIELD_GROUPS), or all of them.
    group: { type: String, default: null },
    // The key of a field left out: set somewhere else.
    without: { type: String, default: null },
    // Not in the editor's panel: there an image is changed in the email.
    picksImage: { type: Boolean, default: true },
  },
  data: () => ({ alignments: ALIGNMENTS }),
  computed: {
    fields() {
      if (!this.element) return [];
      return fieldsOf(this.element.type, this.group).filter(
        (field) => field.key !== this.without
      );
    },
  },
  methods: {
    // Emitted rather than mutated in place, so the parent stays the single
    // owner of the state — which is what will let it move onto the Mosaico
    // model unchanged when inline editing arrives.
    update(key, value) {
      this.$emit('change', { key, value });
    },
    onNumber(field, event) {
      const parsed = Number.parseInt(event.target.value, 10);
      if (Number.isFinite(parsed)) this.update(field.key, parsed);
    },
    // Handled by the modal, which is the one holding the view-model the
    // gallery dialog lives on.
    pickImage(key) {
      this.$emit('pick-image', key);
    },
    // A method rather than a ternary in the template: an apostrophe inside a
    // Vue expression cannot be escaped when the template is itself a JS
    // template literal — `\'` becomes `'` before Vue ever sees it, and the
    // expression fails to compile, taking the whole panel down with it.
    pickLabel(field) {
      return this.label(
        this.element[field.key]
          ? 'block-builder-change-image'
          : 'block-builder-choose-image'
      );
    },
    // Ids tying each label to its control, unique per panel instance.
    controlId(field) {
      return `bb-field-${this._uid}-${field.key}`;
    },
    labelId(field) {
      return `${this.controlId(field)}-label`;
    },
    // A real <label for> where the control is an input; the others — the text
    // editor, the image picker, the alignment group — point back at the label
    // with aria-labelledby instead.
    labelTarget(field) {
      return INPUT_TYPES.has(field.type) ? this.controlId(field) : null;
    },
    // A method for the same reason: the keys hold dashes, and a template-literal
    // template is a poor place to quote them.
    label(key) {
      return this.labels[key] || key;
    },
    placeholder(field) {
      return field.placeholderKey ? this.label(field.placeholderKey) : null;
    },
  },
  template: `<div class="bb-settings">
  <p v-if="!element" class="bb-settings__empty">{{ label('block-builder-select-element') }}</p>
  <div v-else>
    <div v-for="field in fields" :key="field.key" class="bb-settings__field" :class="'bb-settings__field--' + field.key">
      <label
        :id="labelId(field)"
        :for="labelTarget(field)"
        class="bb-settings__label">{{ label(field.labelKey) }}</label>

      <rich-text-field
        v-if="field.type === 'richtext'"
        :value="element[field.key]"
        :labelledby="labelId(field)"
        :placeholder="placeholder(field)"
        :inline="Boolean(field.inline)"
        @input="update(field.key, $event)" />

      <div
        v-else-if="field.type === 'image'"
        class="bb-settings__image"
        role="group"
        :aria-labelledby="labelId(field)">
        <div
          v-if="element[field.key]"
          class="bb-settings__thumb"
          :style="{ backgroundImage: 'url(' + element[field.key] + ')' }"></div>
        <div v-else class="bb-settings__thumb bb-settings__thumb--empty"><span class="lucide lucide-image" aria-hidden="true"></span></div>
        <button
          v-if="picksImage"
          type="button"
          class="bb-settings__pick"
          @click.prevent="pickImage(field.key)">{{ pickLabel(field) }}</button>
      </div>

      <input
        v-else-if="field.type === 'text'"
        :id="controlId(field)"
        type="text"
        class="bb-settings__input"
        :placeholder="placeholder(field)"
        :value="element[field.key]"
        @input="update(field.key, $event.target.value)" />

      <div v-else-if="field.type === 'color'" class="bb-settings__color">
        <color-field
          opaque
          :id="controlId(field)"
          :value="element[field.key]"
          :label="label(field.labelKey)"
          @input="update(field.key, $event)" />
        <label class="bb-settings__hex" :for="controlId(field)" aria-hidden="true">{{ element[field.key] }}</label>
      </div>

      <div v-else-if="field.type === 'number'" class="bb-settings__number">
        <input
          :id="controlId(field)"
          type="number"
          class="bb-settings__input"
          :min="field.min"
          :max="field.max"
          :value="element[field.key]"
          @input="onNumber(field, $event)" />
        <span class="bb-settings__unit" aria-hidden="true">px</span>
      </div>

      <div
        v-else-if="field.type === 'align'"
        class="bb-settings__group"
        role="group"
        :aria-labelledby="labelId(field)">
        <button
          v-for="option in alignments"
          :key="option.value"
          type="button"
          class="bb-settings__choice"
          :class="{ 'bb-settings__choice--on': element[field.key] === option.value }"
          :aria-pressed="String(element[field.key] === option.value)"
          @click.prevent="update(field.key, option.value)">{{ label(option.labelKey) }}</button>
      </div>
    </div>
  </div>
</div>`,
});

module.exports = {
  ElementSettingsComponent,
  FIELDS,
  FIELD_GROUPS,
  LABEL_KEYS,
  STARTERS,
  fieldsOf,
};
