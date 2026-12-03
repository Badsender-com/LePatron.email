<script>
/**
 * BsAiLanguagePicker — searchable multi-select over the full ISO 639-1 list.
 * A plain <select> is unusable with ~184 entries (dropdown overlays the field,
 * no filtering), so this is a BsAutocomplete with chips: search matches on
 * both the code and the name, accent-insensitively.
 */
import BsAutocomplete from '~/components/form/bs-autocomplete.vue';
import { isoLanguageOptions } from '~/helpers/iso-languages.js';

export default {
  name: 'BsAiLanguagePicker',
  components: { BsAutocomplete },
  inheritAttrs: false,
  props: {
    value: { type: Array, default: () => [] },
    label: { type: String, default: '' },
    hint: { type: String, default: '' },
    disabled: { type: Boolean, default: false },
  },
  computed: {
    options() {
      return isoLanguageOptions(this.$i18n.locale);
    },
  },
};
</script>

<template>
  <bs-autocomplete
    :value="value"
    :label="label"
    :hint="hint"
    :items="options"
    :disabled="disabled"
    multiple
    chips
    small-chips
    deletable-chips
    clearable
    dense
    @input="$emit('input', $event)"
  />
</template>
