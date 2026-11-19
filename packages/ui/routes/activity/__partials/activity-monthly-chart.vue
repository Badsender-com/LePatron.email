<script>
import ActivityChart from '~/components/activity/activity-chart.vue';
import {
  chartAlternative,
  formatCount,
  formatMonth,
  formatMonthShort,
  isEmptySeries,
  sectionState,
} from '~/helpers/activity.js';

// Emails and templates created, one bar pair per month.
export default {
  name: 'ActivityMonthlyChart',
  components: { ActivityChart },
  props: {
    months: { type: Array, default: () => [] },
    loading: { type: Boolean, default: false },
    error: { type: Boolean, default: false },
  },
  computed: {
    locale() {
      return this.$i18n.locale;
    },
    state() {
      const empty = isEmptySeries(this.months, ['emails', 'templates']);
      return sectionState({
        loading: this.loading,
        error: this.error,
        items: empty ? [] : this.months,
      });
    },
    labels() {
      return this.months.map(({ month }) =>
        formatMonthShort(month, this.locale)
      );
    },
    datasets() {
      return [
        {
          label: this.$t('activity.emailsCreated'),
          data: this.months.map((row) => row.emails),
          color: 'accent',
        },
        {
          label: this.$t('activity.templatesCreated'),
          data: this.months.map((row) => row.templates),
          color: 'secondary',
        },
      ];
    },
    // The key figures in words: the chart's text alternative.
    alternative() {
      return [
        ['emails', 'activity.emailsCreated'],
        ['templates', 'activity.templatesCreated'],
      ]
        .map(([key, label]) =>
          chartAlternative({
            metricLabel: this.$t(label),
            months: this.months.map((row) => ({
              month: row.month,
              value: row[key],
            })),
            locale: this.locale,
          })
        )
        .join(' ');
    },
    tableMonths() {
      return this.months.map(({ month }) => formatMonth(month, this.locale));
    },
  },
  methods: {
    formatValue(value) {
      return formatCount(value, this.locale);
    },
  },
};
</script>

<template>
  <v-card outlined class="activity-monthly-chart">
    <v-card-title class="text-h6">{{ $t('activity.chartTitle') }}</v-card-title>
    <v-card-subtitle>{{ $t('activity.chartHint') }}</v-card-subtitle>
    <v-card-text :aria-busy="String(state === 'loading')">
      <v-skeleton-loader v-if="state === 'loading'" type="image" height="320" />
      <div
        v-else-if="state === 'error'"
        class="activity-monthly-chart__message"
        role="alert"
      >
        <v-icon
          color="error"
          class="mb-2"
          v-text="'mdi-alert-circle-outline'"
        />
        <p class="mb-3">{{ $t('activity.error') }}</p>
        <v-btn outlined color="primary" @click="$emit('retry')">
          {{ $t('activity.retry') }}
        </v-btn>
      </div>
      <div
        v-else-if="state === 'empty'"
        class="activity-monthly-chart__message"
      >
        <v-icon class="mb-2" v-text="'mdi-chart-bar'" />
        <p class="mb-0">{{ $t('activity.empty') }}</p>
      </div>
      <activity-chart
        v-else
        :labels="labels"
        :datasets="datasets"
        :alternative="alternative"
        :caption="$t('activity.tableCaption')"
        :category-label="$t('activity.month')"
        :format-value="formatValue"
      />
    </v-card-text>
  </v-card>
</template>

<style scoped>
.activity-monthly-chart__message {
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  min-height: 320px;
  text-align: center;
}
</style>
