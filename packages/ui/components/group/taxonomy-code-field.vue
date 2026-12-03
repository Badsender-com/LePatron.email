<script>
import BsAutocomplete from '~/components/form/bs-autocomplete.vue';
import {
  codeOptions,
  splitLocale,
  joinLocale,
} from '~/helpers/taxonomy-roles.js';

/**
 * The normalised code of a value whose dimension has a role (ADR-0023): a
 * language, a country, or a locale picked as a language and an optional
 * country. Named in the admin's language and searched by name or by code; the
 * identifier beside it stays free.
 */
export default {
  name: 'BsTaxonomyCodeField',
  components: { BsAutocomplete },
  props: {
    // `language`, `country` or `locale`.
    role: { type: String, required: true },
    value: { type: String, default: null },
    disabled: { type: Boolean, default: false },
  },
  computed: {
    languages() {
      return codeOptions('language', this.$i18n.locale);
    },
    countries() {
      return codeOptions('country', this.$i18n.locale);
    },
    locale() {
      return splitLocale(this.value);
    },
    hintId() {
      return `taxonomy-code-hint-${this._uid}`;
    },
  },
  methods: {
    setLocale(part, code) {
      this.$emit(
        'input',
        joinLocale({ ...this.locale, [part]: code || null }) || null
      );
    },
  },
};
</script>

<template>
  <fieldset
    v-if="role === 'locale'"
    class="taxonomy-code"
    :aria-describedby="hintId"
  >
    <legend class="taxonomy-code__legend">
      {{ $t('taxonomy.values.form.code.locale') }}
    </legend>
    <div class="taxonomy-code__pair">
      <bs-autocomplete
        :value="locale.language"
        :label="$t('taxonomy.values.form.codeLanguage')"
        :items="languages"
        :disabled="disabled"
        clearable
        @input="setLocale('language', $event)"
      />
      <bs-autocomplete
        :value="locale.country"
        :label="$t('taxonomy.values.form.codeCountry')"
        :items="countries"
        :disabled="disabled || !locale.language"
        clearable
        @input="setLocale('country', $event)"
      />
    </div>
    <div :id="hintId" class="taxonomy-code__hint">
      {{ $t('taxonomy.values.form.codeHint') }}
    </div>
  </fieldset>
  <bs-autocomplete
    v-else
    :value="value"
    :label="$t(`taxonomy.values.form.code.${role}`)"
    :items="role === 'country' ? countries : languages"
    :hint="$t('taxonomy.values.form.codeHint')"
    :disabled="disabled"
    clearable
    @input="$emit('input', $event || null)"
  />
</template>

<style lang="scss" scoped>
// The language and the country make one code: grouped under one legend, the
// hint shared below them. Same type as a bs-autocomplete label and hint.
.taxonomy-code {
  border: 0;
  margin: 0 0 1rem;
  padding: 0;
  min-width: 0;

  &__legend {
    font-size: 0.75rem;
    font-weight: 500;
    color: var(--gray-700);
    margin-bottom: 0.375rem;
    padding: 0;
  }

  &__pair {
    display: grid;
    grid-template-columns: 1fr 1fr;
    gap: 0 0.75rem;

    // Each select keeps its own bottom margin; the hint sits right under them.
    ::v-deep .bs-autocomplete {
      margin-bottom: 0;
    }

    @media (max-width: 600px) {
      grid-template-columns: 1fr;
      gap: 0.75rem;
    }
  }

  &__hint {
    font-size: 0.75rem;
    color: var(--field-placeholder);
    margin-top: 0.25rem;
    padding-left: 2px;
  }
}
</style>
