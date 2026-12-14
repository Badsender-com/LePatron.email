<script>
import ActivityChart from '~/components/activity/activity-chart.vue';
import ActivityMetricIcon from '~/components/activity/activity-metric-icon.vue';
import {
  chartAlternative,
  dayAlternative,
  formatCount,
  formatMonthShort,
  isEmptySeries,
  monthAt,
  selectedIndexOf,
  sectionState,
} from '~/helpers/activity.js';

// One monthly chart of the page: one or several metrics of the summary, one
// bar group (or line) per month. Used for every chart, so each one has the
// same states, text alternative and data table.
export default {
  name: 'ActivityMonthlyChart',
  components: { ActivityChart, ActivityMetricIcon },
  props: {
    months: { type: Array, default: () => [] },
    // [{ key, label, color }]: a key of the summary rows and its theme colour.
    series: { type: Array, required: true },
    title: { type: String, required: true },
    hint: { type: String, default: '' },
    caption: { type: String, required: true },
    type: { type: String, default: 'bar' },
    // The metric of the chart, for the icon of its title.
    metric: { type: String, default: '' },
    // The month picked on the page: its bar stands out.
    selectedMonth: { type: String, default: '' },
    // A period of a single month is drawn by day: `days` is `{ day, emails }`
    // for each day of `dayMonth` ('YYYY-MM'). The months are drawn otherwise.
    days: { type: Array, default: null },
    dayMonth: { type: String, default: '' },
    categoryLabel: { type: String, default: '' },
    loading: { type: Boolean, default: false },
    error: { type: Boolean, default: false },
  },
  computed: {
    locale() {
      return this.$i18n.locale;
    },
    daily() {
      return Array.isArray(this.days);
    },
    // What is drawn: a bar per day, or a bar per month.
    rows() {
      return this.daily ? this.days : this.months;
    },
    state() {
      const empty = isEmptySeries(
        this.rows,
        this.series.map(({ key }) => key)
      );
      return sectionState({
        loading: this.loading,
        error: this.error,
        items: empty ? [] : this.rows,
      });
    },
    // A month is picked in the table and on the monthly chart; the days of a
    // month are not picked.
    selectedIndex() {
      return this.daily ? -1 : selectedIndexOf(this.months, this.selectedMonth);
    },
    labels() {
      return this.daily
        ? this.days.map(({ day }) => String(day))
        : this.months.map(({ month }) => formatMonthShort(month, this.locale));
    },
    datasets() {
      return this.series.map(({ key, label, color }) => ({
        label,
        data: this.rows.map((row) => row[key]),
        color,
      }));
    },
    // The key figures in words: the chart's text alternative.
    alternative() {
      if (this.daily) {
        return this.series
          .map(({ key, label }) =>
            dayAlternative({
              metricLabel: label,
              month: this.dayMonth,
              days: this.days.map((row) => ({
                day: row.day,
                value: row[key],
              })),
              locale: this.locale,
            })
          )
          .join(' ');
      }
      return this.series
        .map(({ key, label }) =>
          chartAlternative({
            metricLabel: label,
            months: this.months.map((row) => ({
              month: row.month,
              value: row[key],
            })),
            locale: this.locale,
          })
        )
        .join(' ');
    },
  },
  methods: {
    pick(index) {
      if (this.daily) return;
      this.$emit('select', monthAt(this.months, index));
    },
    formatValue(value) {
      return formatCount(value, this.locale);
    },
  },
};
</script>

<template>
  <!-- The title and the hint head the section, as the lists do; the card
       holds the chart alone. -->
  <section class="activity-monthly-chart">
    <header class="activity-monthly-chart__header">
      <h2 class="activity-monthly-chart__title">
        <activity-metric-icon v-if="metric" :metric="metric" :size="32" />
        <span>{{ title }}</span>
      </h2>
      <p v-if="hint" class="activity-monthly-chart__hint">{{ hint }}</p>
    </header>
    <v-card
      outlined
      class="activity-monthly-chart__card activity-monthly-chart__body"
      :aria-busy="String(state === 'loading')"
    >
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
        role="status"
        class="activity-monthly-chart__message"
      >
        <v-icon class="mb-2" v-text="'mdi-chart-bar'" />
        <p class="mb-0">{{ $t('activity.empty') }}</p>
      </div>
      <activity-chart
        v-else
        :type="type"
        :labels="labels"
        :datasets="datasets"
        :alternative="alternative"
        :caption="caption"
        :category-label="categoryLabel || $t('activity.month')"
        :format-value="formatValue"
        :selected-index="selectedIndex"
        @select="pick"
      />
    </v-card>
  </section>
</template>

<style lang="scss" scoped>
.activity-monthly-chart {
  &__header {
    margin-bottom: 16px;
  }

  &__card {
    border-radius: 10px;
  }

  &__title {
    display: flex;
    align-items: center;
    gap: 12px;
    margin: 0;
    font-size: 1.125rem;
    font-weight: 600;
    line-height: 1.4;
    color: var(--gray-900);
  }

  &__hint {
    margin: 4px 0 0;
    font-size: 0.875rem;
    color: var(--gray-700);
  }

  &__body {
    padding: 20px;
  }

  &__message {
    display: flex;
    flex-direction: column;
    align-items: center;
    justify-content: center;
    min-height: 320px;
    text-align: center;
    color: var(--gray-700);
  }
}
</style>
