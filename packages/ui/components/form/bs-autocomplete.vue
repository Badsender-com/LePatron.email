<script>
/**
 * BsAutocomplete - a select that searches its options, label above input
 *
 * The BsSelect of a long list (the ~184 languages, the ~250 countries): what
 * is typed filters the options by their name or their code, whatever its case
 * and accents, the option whose code it is first. Single or multiple; chips
 * and the like pass through to Vuetify's autocomplete.
 *
 * Usage:
 * <bs-autocomplete
 *   v-model="value"
 *   :label="$t('field.label')"
 *   :items="options"
 *   :hint="$t('field.hint')"
 * />
 */
import mixinInputId from '~/helpers/mixins/mixin-input-id.js';
import { matchesSearch, rankBySearch } from '~/helpers/search-options.js';

export default {
  name: 'BsAutocomplete',
  mixins: [mixinInputId],
  inheritAttrs: false,
  props: {
    value: { type: [String, Number, Array, Object], default: null },
    label: { type: String, default: '' },
    hint: { type: String, default: '' },
    items: { type: Array, default: () => [] },
    errorMessages: { type: [String, Array], default: () => [] },
    disabled: { type: Boolean, default: false },
    required: { type: Boolean, default: false },
    placeholder: { type: String, default: '' },
    multiple: { type: Boolean, default: false },
    clearable: { type: Boolean, default: false },
  },
  data() {
    return { searchText: '' };
  },
  computed: {
    // The option whose code is typed comes first (see rankBySearch).
    rankedItems() {
      return rankBySearch(this.items, this.searchText);
    },
    hasError() {
      if (Array.isArray(this.errorMessages)) {
        return this.errorMessages.length > 0;
      }
      return !!this.errorMessages;
    },
    normalizedErrors() {
      if (Array.isArray(this.errorMessages)) {
        return this.errorMessages;
      }
      return this.errorMessages ? [this.errorMessages] : [];
    },
  },
  methods: {
    filter: matchesSearch,
    onInput(value) {
      // With chips, what was typed would linger beside them once a value is
      // picked (§2). A single value is shown in the input itself: Vuetify
      // replaces the search with it.
      if (this.multiple) this.searchText = '';
      this.$emit('input', value);
    },
  },
};
</script>

<template>
  <div
    class="bs-autocomplete"
    :class="{
      'bs-autocomplete--error': hasError,
      'bs-autocomplete--disabled': disabled,
    }"
  >
    <label v-if="label" :for="inputId" class="bs-autocomplete__label">
      {{ label }}
      <span v-if="required" class="bs-autocomplete__required">*</span>
    </label>
    <v-autocomplete
      :id="inputId"
      :value="value"
      :search-input.sync="searchText"
      :aria-required="required ? 'true' : null"
      :aria-invalid="hasError ? 'true' : null"
      :aria-describedby="describedBy"
      v-bind="$attrs"
      :items="rankedItems"
      :filter="filter"
      :placeholder="placeholder"
      :disabled="disabled"
      :multiple="multiple"
      :clearable="clearable"
      :error-messages="normalizedErrors"
      solo
      flat
      hide-details="auto"
      class="bs-autocomplete__input"
      @input="onInput"
      @focus="$emit('focus', $event)"
      @blur="$emit('blur', $event)"
    >
      <template #message="{ message, key }">
        <span :id="key === 0 ? errorId : null">{{ message }}</span>
      </template>
    </v-autocomplete>
    <div v-if="hint && !hasError" :id="hintId" class="bs-autocomplete__hint">
      {{ hint }}
    </div>
  </div>
</template>

<style lang="scss" scoped>
.bs-autocomplete {
  margin-bottom: 1rem;

  &__label {
    display: block;
    font-size: 0.75rem;
    font-weight: 500;
    color: var(--gray-700);
    margin-bottom: 0.375rem;
  }

  &__required {
    color: var(--color-error);
    margin-left: 2px;
  }

  &__input {
    &.v-autocomplete.v-text-field--solo {
      ::v-deep .v-input__slot {
        border: 1px solid var(--field-border);
        border-radius: var(--r-sm);
        background: var(--surface);
        min-height: 40px;
        padding: 0 12px;
        transition: border-color 0.2s ease;

        &:hover {
          border-color: var(--field-border-hover);
        }
      }

      &.v-input--is-focused ::v-deep .v-input__slot {
        border-color: var(--v-accent-base, #00acdc);
      }

      &.error--text ::v-deep .v-input__slot {
        border-color: var(--color-error);
      }

      ::v-deep .v-select__selections {
        font-size: 0.875rem;
        padding: 4px 0;
      }

      ::v-deep .v-text-field__details {
        padding: 4px 0 0 0;
        min-height: auto;
      }

      ::v-deep .v-messages__message {
        font-size: 0.75rem;
      }
    }
  }

  &__hint {
    font-size: 0.75rem;
    color: var(--field-placeholder);
    margin-top: 0.25rem;
    padding-left: 2px;
  }

  &--disabled {
    opacity: 0.6;
    pointer-events: none;
  }

  &--error {
    .bs-autocomplete__label {
      color: var(--color-error);
    }
  }
}
</style>
