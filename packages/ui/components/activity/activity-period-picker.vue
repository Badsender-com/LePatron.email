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

// The period filter of the Activity page: a select of shortcuts, like the
// other filters (bs-select), and, for `Custom` only, a range of months,
// [month][year] → [month][year], right after it. Calendar months of Paris, both
// ends included: the bounds come from packages/shared/activity/period.js, as on
// the server. It emits `input` with { preset, from, to } and never a range the
// server would refuse: a custom range that is not valid keeps the last good
// period and says why (`problem`, which the page shows under its filters).
//
// The root is `display: contents`: the select and the range are items of the
// filters row of the page, which holds them on one line.
export default {
  name: 'ActivityPeriodPicker',
  components: { BsSelect },
  props: {
    // { preset, from, to }
    value: { type: Object, required: true },
    // The first month that holds data ('YYYY-MM'), or none: where `Since the
    // start` begins, and the first year a custom range offers.
    firstMonth: { type: String, default: null },
  },
  data() {
    return { draft: this.draftOf(this.value), problem: null };
  },
  computed: {
    locale() {
      return this.$i18n.locale;
    },
    shortcuts() {
      return PERIOD_SHORTCUTS.map((preset) => ({
        value: preset,
        text: this.$t(`activity.preset.${preset}`),
      }));
    },
    // A label of nothing but a non-breaking space: it keeps the year fields level
    // with the month fields, which have a visible label.
    blankLabel: () => '\u00a0',
    isCustom() {
      return this.value.preset === PRESETS.CUSTOM;
    },
    months() {
      return monthOptions(this.locale);
    },
    years() {
      return yearOptions(undefined, this.firstMonth).map((year) => ({
        value: year,
        text: String(year),
      }));
    },
  },
  watch: {
    // The period changed from outside (a shortcut elsewhere on the page).
    value(period) {
      this.draft = this.draftOf(period);
      this.problem = null;
      this.$emit('problem', '');
    },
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
      this.$emit('input', periodOfPreset(preset, undefined, this.firstMonth));
    },
    // A change of one of the four selects.
    edit(key, value) {
      this.draft = { ...this.draft, [key]: value };
      const from = this.monthOfDraft(this.draft.fromYear, this.draft.fromMonth);
      const to = this.monthOfDraft(this.draft.toYear, this.draft.toMonth);
      this.problem = customRangeProblem(from, to);
      this.$emit(
        'problem',
        this.problem ? this.$t(`activity.${this.problem}`) : ''
      );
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
      class="activity-period__preset"
      :value="value.preset"
      :items="shortcuts"
      :label="$t('activity.period')"
      item-value="value"
      item-text="text"
      dense
      @input="choose"
    />
    <!-- Only `Custom` adds fields: [month][year] → [month][year]. -->
    <div v-if="isCustom" class="activity-period__custom">
      <div class="activity-period__pair">
        <bs-select
          :value="draft.fromMonth"
          :items="months"
          :label="$t('activity.periodFrom')"
          :aria-label="$t('activity.periodFromMonth')"
          item-value="value"
          item-text="text"
          dense
          @input="edit('fromMonth', $event)"
        />
        <bs-select
          :value="draft.fromYear"
          :items="years"
          :label="blankLabel"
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
          :label="$t('activity.periodTo')"
          :aria-label="$t('activity.periodToMonth')"
          item-value="value"
          item-text="text"
          dense
          @input="edit('toMonth', $event)"
        />
        <bs-select
          :value="draft.toYear"
          :items="years"
          :label="blankLabel"
          :aria-label="$t('activity.periodToYear')"
          item-value="value"
          item-text="text"
          dense
          @input="edit('toYear', $event)"
        />
      </div>
    </div>
  </div>
</template>

<style lang="scss" scoped>
// Items of the page's filters row, not a box of their own.
.activity-period {
  display: contents;

  &__preset {
    flex: 0 1 220px;
    min-width: 180px;
  }

  // [month][year] → [month][year]: as high and as styled as the other fields.
  &__custom {
    display: flex;
    flex: 0 1 auto;
    align-items: flex-start;
    gap: 0 8px;
  }

  &__pair {
    display: grid;
    grid-template-columns: minmax(120px, 140px) minmax(88px, 100px);
    gap: 0 8px;
  }

  // Level with the fields, under the label row.
  &__arrow {
    margin-top: 30px;
    color: var(--gray-700);
  }
}

@media (max-width: 600px) {
  .activity-period__preset {
    flex-basis: 100%;
  }

  .activity-period__custom {
    flex-wrap: wrap;
    width: 100%;
  }

  .activity-period__pair {
    grid-template-columns: 1fr 100px;
    width: 100%;
  }

  .activity-period__arrow {
    transform: rotate(90deg);
    margin: 0 auto 8px;
  }
}
</style>
