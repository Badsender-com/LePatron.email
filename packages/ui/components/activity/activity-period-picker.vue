<script>
import BsSelect from '~/components/form/bs-select.vue';
import {
  PERIOD_SHORTCUTS,
  PRESETS,
  customRangeProblem,
  monthOptions,
  periodOfPreset,
  yearOptions,
} from '~/helpers/activity.js';

// The period filter of the Activity page: the shortcuts all in sight (a row of
// toggle buttons, a list on a phone), and, for `Custom`, a range of months,
// [month][year] → [month][year]. Calendar months of Paris, both ends included:
// the bounds come from packages/shared/activity/period.js, as on the server.
// It emits `input` with { preset, from, to } and never a range the server would
// refuse: a custom range that is not valid keeps the last good period and says
// why.
export default {
  name: 'ActivityPeriodPicker',
  components: { BsSelect },
  props: {
    // { preset, from, to }
    value: { type: Object, required: true },
    // Said under the shortcuts, eg. that `All` is limited to 24 months.
    note: { type: String, default: '' },
  },
  data() {
    return { draft: this.draftOf(this.value), problem: null, uid: 0 };
  },
  computed: {
    locale() {
      return this.$i18n.locale;
    },
    shortcuts() {
      return PERIOD_SHORTCUTS.map((preset) => ({
        preset,
        text: this.$t(`activity.preset.${preset}`),
        pressed: preset === this.value.preset,
      }));
    },
    isCustom() {
      return this.value.preset === PRESETS.CUSTOM;
    },
    months() {
      return monthOptions(this.locale);
    },
    years() {
      return yearOptions().map((year) => ({ value: year, text: String(year) }));
    },
    // On a phone the shortcuts are a list: eight buttons would not fit.
    compact() {
      return this.$vuetify.breakpoint.xsOnly;
    },
    problemText() {
      return this.problem ? this.$t(`activity.${this.problem}`) : '';
    },
  },
  watch: {
    // The period changed from outside (a shortcut elsewhere on the page).
    value(period) {
      this.draft = this.draftOf(period);
      this.problem = null;
    },
  },
  created() {
    this.uid = this._uid;
  },
  methods: {
    draftOf({ from, to }) {
      const [fromYear, fromMonth] = from.split('-').map(Number);
      const [toYear, toMonth] = to.split('-').map(Number);
      return { fromYear, fromMonth, toYear, toMonth };
    },
    monthOfDraft(year, month) {
      return `${year}-${String(month).padStart(2, '0')}`;
    },
    choose(preset) {
      if (preset === this.value.preset) return;
      // `Custom` starts from the range on screen, which the user then edits.
      if (preset === PRESETS.CUSTOM) {
        this.$emit('input', {
          preset,
          from: this.value.from,
          to: this.value.to,
        });
        return;
      }
      this.$emit('input', periodOfPreset(preset));
    },
    // A change of one of the four selects.
    edit(key, value) {
      this.draft = { ...this.draft, [key]: value };
      const from = this.monthOfDraft(this.draft.fromYear, this.draft.fromMonth);
      const to = this.monthOfDraft(this.draft.toYear, this.draft.toMonth);
      this.problem = customRangeProblem(from, to);
      if (!this.problem) {
        this.$emit('input', { preset: PRESETS.CUSTOM, from, to });
      }
    },
  },
};
</script>

<template>
  <div class="activity-period">
    <bs-select
      v-if="compact"
      :value="value.preset"
      :items="shortcuts.map(({ preset, text }) => ({ value: preset, text }))"
      :label="$t('activity.period')"
      item-value="value"
      item-text="text"
      dense
      @input="choose"
    />
    <div v-else class="activity-period__row">
      <span :id="`activity-period-label-${uid}`" class="activity-period__label">
        {{ $t('activity.period') }}
      </span>
      <div
        role="group"
        :aria-labelledby="`activity-period-label-${uid}`"
        class="activity-period__shortcuts"
      >
        <button
          v-for="shortcut in shortcuts"
          :key="shortcut.preset"
          type="button"
          class="activity-period__shortcut"
          :class="{ 'activity-period__shortcut--on': shortcut.pressed }"
          :aria-pressed="String(shortcut.pressed)"
          @click="choose(shortcut.preset)"
        >
          {{ shortcut.text }}
        </button>
      </div>
    </div>

    <div v-if="isCustom" class="activity-period__custom">
      <div class="activity-period__pair">
        <bs-select
          :value="draft.fromMonth"
          :items="months"
          :aria-label="$t('activity.periodFromMonth')"
          item-value="value"
          item-text="text"
          dense
          @input="edit('fromMonth', $event)"
        />
        <bs-select
          :value="draft.fromYear"
          :items="years"
          :aria-label="$t('activity.periodFromYear')"
          item-value="value"
          item-text="text"
          dense
          @input="edit('fromYear', $event)"
        />
      </div>
      <v-icon class="activity-period__arrow" aria-hidden="true">
        mdi-arrow-right
      </v-icon>
      <div class="activity-period__pair">
        <bs-select
          :value="draft.toMonth"
          :items="months"
          :aria-label="$t('activity.periodToMonth')"
          item-value="value"
          item-text="text"
          dense
          @input="edit('toMonth', $event)"
        />
        <bs-select
          :value="draft.toYear"
          :items="years"
          :aria-label="$t('activity.periodToYear')"
          item-value="value"
          item-text="text"
          dense
          @input="edit('toYear', $event)"
        />
      </div>
    </div>
    <p v-if="problemText" class="activity-period__problem" role="alert">
      <v-icon x-small class="mr-1" v-text="'mdi-alert-circle-outline'" />
      {{ problemText }}
    </p>
    <p v-else-if="note" class="activity-period__note">
      <v-icon x-small class="mr-1" v-text="'mdi-information-outline'" />
      {{ note }}
    </p>
  </div>
</template>

<style lang="scss" scoped>
.activity-period {
  &__row {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: 8px 16px;
    padding-bottom: 16px;
  }

  &__label {
    font-size: 0.875rem;
    font-weight: 500;
    color: var(--gray-900);
  }

  &__shortcuts {
    display: flex;
    flex-wrap: wrap;
    gap: 8px;
  }

  // A toggle, not a tab: it says it is pressed, by its colour and by
  // `aria-pressed`. No shadow.
  &__shortcut {
    padding: 6px 14px;
    font-size: 0.875rem;
    line-height: 1.25;
    color: var(--gray-900);
    background: #fff;
    border: 1px solid var(--gray-300);
    border-radius: 999px;
    box-shadow: none;
    cursor: pointer;

    &:hover {
      background: var(--gray-100);
    }

    &:focus-visible {
      outline: 2px solid var(--v-accent-base);
      outline-offset: 1px;
    }

    &--on,
    &--on:hover {
      font-weight: 600;
      color: var(--v-primary-base);
      background: rgba(0, 0, 0, 0.04);
      border-color: var(--v-primary-base);
    }
  }

  // [month][year] → [month][year], as high and as styled as the other fields
  // of the page.
  &__custom {
    display: flex;
    flex-wrap: wrap;
    align-items: flex-start;
    gap: 0 12px;
  }

  &__pair {
    display: grid;
    grid-template-columns: minmax(140px, 1fr) minmax(100px, 120px);
    gap: 0 8px;
    min-width: 260px;
  }

  &__arrow {
    margin-top: 12px;
    color: var(--gray-700);
  }

  &__problem,
  &__note {
    display: flex;
    align-items: center;
    margin: 0 0 12px;
    font-size: 0.75rem;
  }

  &__problem {
    color: var(--v-error-base);
  }

  &__note {
    color: var(--gray-800);
  }
}

@media (max-width: 600px) {
  .activity-period__pair {
    grid-template-columns: 1fr 100px;
    min-width: 0;
    width: 100%;
  }

  .activity-period__arrow {
    transform: rotate(90deg);
    margin: 0 auto 8px;
  }
}
</style>
