<script>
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
// panel shows them and sends each change back (`period`, `filters`).
export default {
  name: 'ActivityPlatformFilters',
  components: { ActivityPeriodPicker, BsSelect },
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
  <!-- The look of the filters of the email listing: a bordered panel, the
       labels above the fields. -->
  <section class="activity-filters" :aria-label="$t('activity.filters')">
    <div class="activity-filters__row">
      <activity-period-picker
        :value="period"
        :first-month="firstMonth"
        @input="$emit('period', $event)"
        @problem="periodProblem = $event"
      />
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
    </div>
    <!-- What would make a field taller sits under the row, not in it. -->
    <p v-if="periodProblem" class="activity-filters__note" role="alert">
      <v-icon x-small class="mr-1" v-text="'mdi-alert-circle-outline'" />
      {{ periodProblem }}
    </p>
    <p v-else-if="periodNote" class="activity-filters__note">
      <v-icon x-small class="mr-1" v-text="'mdi-information-outline'" />
      {{ periodNote }}
    </p>
    <p v-if="onlyActiveShown" class="activity-filters__note">
      <v-icon x-small class="mr-1" v-text="'mdi-information-outline'" />
      {{ $t('activity.statusFilterHint') }}
    </p>
  </section>
</template>

<style lang="scss" scoped>
// The panel of the email listing's filters (mailings-filters.vue): the fields
// on one line on a desktop, the notes under them.
.activity-filters {
  padding: 16px 16px 4px;
  background: var(--surface-muted);
  border: 1px solid var(--gray-300);
  border-radius: 10px;

  &__row {
    display: flex;
    flex-wrap: wrap;
    align-items: flex-start;
    gap: 0 16px;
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
    margin: 0 0 12px;
    font-size: 0.75rem;
    color: var(--gray-800);
  }
}
</style>
