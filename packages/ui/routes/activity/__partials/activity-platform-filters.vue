<script>
import ActivityInfoTip from '~/components/activity/activity-info-tip.vue';
import ActivityPeriodPicker from '~/components/activity/activity-period-picker.vue';
import BsSelect from '~/components/form/bs-select.vue';
import { groupStatusLabelKey } from '~/helpers/group-status.js';
import {
  ALL_COMPANIES,
  ALL_STATUSES,
  DEFAULT_PLATFORM_STATUSES,
  PRESETS,
  PLATFORM_STATUS_OPTIONS,
  formatMonth,
  selectCompanies,
  selectStatuses,
  statusSelectionOf,
} from '~/helpers/activity.js';

// The filters of the Platform view (ADR 0030): the period, the companies and
// their statuses. The view owns them and reads the figures with them; this
// row shows them and sends each change back (`period`, `filters`). What a
// filter leaves out is said in a tooltip next to it, not in a line of text.
export default {
  name: 'ActivityPlatformFilters',
  components: { ActivityInfoTip, ActivityPeriodPicker, BsSelect },
  props: {
    // { preset, from, to }
    period: { type: Object, required: true },
    // { statuses, companies }
    filters: { type: Object, required: true },
    // The companies of the statuses shown, to filter on: { id, name }.
    companyOptions: { type: Array, default: () => [] },
    // The oldest month with a rollup, whatever the period.
    firstMonth: { type: String, default: null },
  },
  data: () => ({
    // Why a custom range was not taken, under the filters.
    periodProblem: '',
  }),
  computed: {
    // The hint says only the active companies are shown: true for the default
    // selection alone, so it goes as soon as another status is ticked.
    onlyActiveShown() {
      return (
        this.filters.statuses.length === DEFAULT_PLATFORM_STATUSES.length &&
        DEFAULT_PLATFORM_STATUSES.every((status) =>
          this.filters.statuses.includes(status)
        )
      );
    },
    locale() {
      return this.$i18n.locale;
    },
    // `Since the start` begins at the oldest month with a rollup: this view
    // reads rollups, not the emails, so it says where its figures begin
    // rather than claim to know that nothing is older.
    periodNote() {
      return this.period.preset === PRESETS.ALL && this.firstMonth
        ? this.$t('activity.periodFromRollups', {
            month: formatMonth(this.firstMonth, this.locale),
          })
        : '';
    },
    // `All` first, like the company filter: it replaces checking each status.
    statusItems() {
      return [
        { value: ALL_STATUSES, text: this.$t('activity.allStatuses') },
        ...PLATFORM_STATUS_OPTIONS.map((value) => ({
          value,
          text: this.statusText(value),
        })),
      ];
    },
    // What the select shows as checked: `All` alone when every status is.
    statusSelection() {
      return statusSelectionOf(this.filters.statuses);
    },
    // `All` first: checked by default, it replaces checking every company.
    companyItems() {
      return [
        { value: ALL_COMPANIES, text: this.$t('activity.allCompanies') },
        ...this.companyOptions.map(({ id, name }) => ({
          value: id,
          text: name,
        })),
      ];
    },
  },
  methods: {
    // The wording of the companies list.
    statusText(status) {
      const key = groupStatusLabelKey(status);
      return key ? this.$t(key) : status;
    },
    changeCompanies(selection) {
      this.$emit('filters', {
        ...this.filters,
        companies: selectCompanies(selection),
      });
    },
    changeStatuses(selection) {
      this.$emit('filters', {
        ...this.filters,
        statuses: selectStatuses(selection),
      });
    },
  },
};
</script>

<template>
  <!-- Plain fields on one line, right above the KPI cards: no panel. -->
  <section class="activity-filters" :aria-label="$t('activity.filters')">
    <div class="activity-filters__row">
      <div class="activity-filters__group">
        <activity-period-picker
          :value="period"
          :first-month="firstMonth"
          @input="$emit('period', $event)"
          @problem="periodProblem = $event"
        />
        <activity-info-tip
          v-if="periodNote"
          class="activity-filters__tip"
          :text="periodNote"
          :label="$t('activity.aboutInfo', { name: $t('activity.period') })"
        />
      </div>
      <bs-select
        :value="filters.companies"
        class="activity-filters__field"
        :items="companyItems"
        :label="$t('activity.filterCompanies')"
        item-value="value"
        item-text="text"
        multiple
        small-chips
        dense
        @input="changeCompanies"
      />
      <div class="activity-filters__group">
        <bs-select
          :value="statusSelection"
          class="activity-filters__field"
          :items="statusItems"
          :label="$t('activity.filterStatus')"
          item-value="value"
          item-text="text"
          multiple
          small-chips
          dense
          @input="changeStatuses"
        />
        <activity-info-tip
          v-if="onlyActiveShown"
          class="activity-filters__tip"
          :text="$t('activity.statusFilterHint')"
          :label="
            $t('activity.aboutInfo', { name: $t('activity.filterStatus') })
          "
        />
      </div>
    </div>
    <!-- A range the page cannot take is said under the row. -->
    <p v-if="periodProblem" class="activity-filters__note" role="alert">
      <v-icon x-small class="mr-1" v-text="'mdi-alert-circle-outline'" />
      {{ periodProblem }}
    </p>
  </section>
</template>

<style lang="scss" scoped>
// The fields of the row, with no panel around them: the space under the last
// field (the select's own margin) is the space above the KPI cards.
.activity-filters {
  margin-bottom: -8px;

  &__row {
    display: flex;
    flex-wrap: wrap;
    align-items: flex-start;
    gap: 0 16px;
  }

  // A field and the info icon that explains it, level with the field.
  &__group {
    display: flex;
    flex-wrap: nowrap;
    align-items: flex-end;
    gap: 0 4px;
  }

  @media (max-width: 600px) {
    &__group {
      flex-basis: 100%;
    }
  }

  // Centred on the 40px field, above the select's 16px margin.
  &__tip {
    margin-bottom: 24px;
  }

  &__field {
    flex: 0 1 280px;
    min-width: 200px;

    // On a phone every field takes the line, like the period select.
    @media (max-width: 600px) {
      flex-basis: 100%;
    }
  }

  &__note {
    display: flex;
    align-items: center;
    margin: 0 0 16px;
    font-size: 0.75rem;
    color: var(--danger-ink);
  }
}
</style>
