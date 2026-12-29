'use strict';

// The settings of each element type: the table the settings panel is drawn from
// (element-settings.js).
//
// Labels are i18n keys, resolved by the modal (see LABEL_KEYS below).
const FIELDS = {
  text: [
    {
      key: 'content',
      labelKey: 'block-builder-field-text',
      type: 'richtext',
      placeholderKey: 'block-builder-starter-text',
    },
    { key: 'align', labelKey: 'block-builder-field-align', type: 'align' },
    {
      key: 'fontSize',
      labelKey: 'block-builder-field-font-size',
      type: 'number',
      min: 8,
      max: 72,
    },
    {
      key: 'lineHeight',
      labelKey: 'block-builder-field-line-height',
      type: 'number',
      min: 8,
      max: 96,
    },
    { key: 'color', labelKey: 'block-builder-field-color', type: 'color' },
  ],
  image: [
    { key: 'src', labelKey: 'block-builder-field-image', type: 'image' },
    { key: 'alt', labelKey: 'block-builder-field-alt', type: 'text' },
    {
      key: 'href',
      labelKey: 'block-builder-field-link-optional',
      type: 'text',
    },
    {
      key: 'width',
      labelKey: 'block-builder-field-width',
      type: 'number',
      min: 20,
      max: 600,
    },
    { key: 'align', labelKey: 'block-builder-field-align', type: 'align' },
  ],
  button: [
    {
      key: 'label',
      labelKey: 'block-builder-field-label',
      type: 'richtext',
      inline: true,
      placeholderKey: 'block-builder-starter-button',
    },
    { key: 'href', labelKey: 'block-builder-field-link', type: 'text' },
    {
      key: 'backgroundColor',
      labelKey: 'block-builder-field-background',
      type: 'color',
    },
    { key: 'color', labelKey: 'block-builder-field-text-color', type: 'color' },
    {
      key: 'borderRadius',
      labelKey: 'block-builder-field-radius',
      type: 'number',
      min: 0,
      max: 50,
    },
    { key: 'align', labelKey: 'block-builder-field-align', type: 'align' },
  ],
  divider: [
    { key: 'color', labelKey: 'block-builder-field-color', type: 'color' },
    {
      key: 'thickness',
      labelKey: 'block-builder-field-thickness',
      type: 'number',
      min: 1,
      max: 12,
    },
  ],
  spacer: [
    {
      key: 'height',
      labelKey: 'block-builder-field-height',
      type: 'number',
      min: 4,
      max: 160,
    },
  ],
};

// The fields that are what the element says or shows, the rest being how it
// looks: the panel of the editor shows them apart, « Contenu » and « Styles »
// (composition-panel), the modal all together.
const CONTENT_KEYS = new Set(['content', 'src', 'alt', 'href', 'label']);
const FIELD_GROUPS = Object.freeze({ CONTENT: 'content', STYLES: 'styles' });

/**
 * The fields of a type, all of them or one group's.
 *
 * @param {string} type
 * @param {string} [group] one of FIELD_GROUPS
 * @returns {Array<Object>}
 */
function fieldsOf(type, group) {
  const fields = FIELDS[type] || [];
  if (!group) return fields;
  return fields.filter(
    (field) => CONTENT_KEYS.has(field.key) === (group === FIELD_GROUPS.CONTENT)
  );
}

module.exports = { FIELDS, FIELD_GROUPS, fieldsOf };
