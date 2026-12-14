<script>
import ActivityChart from '~/components/activity/activity-chart.vue';
import BsSelect from '~/components/form/bs-select.vue';
import {
  COMPARISON_METRICS,
  METRICS,
  comparisonRows,
  formatCount,
  sectionState,
} from '~/helpers/activity.js';

// The one chart of the Platform view (ADR 0030): the companies ranked on the
// metric chosen above it. A monthly chart per company would be as many charts
// as companies; the months are the Company view's, one click away on each
// row. A click on a bar sends its company back (`select`).
export default {
  name: 'ActivityPlatformComparison',
  components: { ActivityChart, BsSelect },
  props: {
    // The companies of the view, as the summary sends them.
    companies: { type: Array, default: () => [] },
    loading: { type: Boolean, default: false },
    failed: { type: Boolean, default: false },
    // The company whose users are listed, '' for none.
    selectedId: { type: String, default: '' },
  },
  data: () => ({
    metric: 'emails',
  }),
  computed: {
    locale() {
      return this.$i18n.locale;
    },
    metricItems() {
      return COMPARISON_METRICS.map((value) => ({
        value,
        text: this.$t(`activity.${this.metricLabelKey(value)}`),
      }));
    },
    // The ranked companies drawn in the chart.
    ranked() {
      return comparisonRows(this.companies, this.metric);
    },
    labels() {
      return this.ranked.map((row) => row.name);
    },
    datasets() {
      return [
        {
          label: this.$t(`activity.${this.metricLabelKey(this.metric)}`),
          data: this.ranked.map((row) => row[this.metric]),
          // The colour of the metric chosen, as on its KPI.
          color: METRICS[this.metric].color,
        },
      ];
    },
    // The ranking in words: the chart's text alternative.
    alternative() {
      const label = this.$t(`activity.${this.metricLabelKey(this.metric)}`);
      const parts = this.ranked.map(
        (row) => `${row.name}: ${formatCount(row[this.metric], this.locale)}`
      );
      return `${label}. ${parts.join('; ')}`;
    },
    // The company whose users are listed stands out on the chart by opacity:
    // the other bars fade, in the same colour.
    chartSelected() {
      return this.selectedId
        ? this.ranked.findIndex(({ id }) => id === this.selectedId)
        : -1;
    },
    chartState() {
      return sectionState({
        loading: this.loading,
        error: this.failed,
        items: this.ranked,
      });
    },
  },
  methods: {
    metricLabelKey(metric) {
      return {
        emails: 'emailsCreated',
        customBlocks: 'customBlocksCreated',
        activeUsers: 'activeUsers',
        templates: 'templatesAvailable',
      }[metric];
    },
    formatValue(value) {
      return formatCount(value, this.locale);
    },
    // A click on a bar of the chart picks the company of that bar.
    pick(index) {
      const company = this.ranked[index];
      if (company) this.$emit('select', company);
    },
  },
};
</script>

<template>
  <!-- The one chart: the companies ranked on one figure. The title, the hint
       and the metric head the section; the card holds the chart alone. -->
  <section class="activity-platform__comparison">
    <header class="activity-platform__chart-header">
      <div class="activity-platform__heading">
        <h2 class="activity-platform__title">
          {{ $t('activity.comparisonTitle') }}
        </h2>
        <p class="activity-platform__hint">
          {{ $t('activity.comparisonHint') }}
        </p>
      </div>
      <bs-select
        v-model="metric"
        class="activity-platform__metric"
        :items="metricItems"
        :label="$t('activity.compareOn')"
        item-value="value"
        item-text="text"
        dense
      />
    </header>
    <v-card
      outlined
      class="activity-platform__chart activity-platform__chart-body"
      :aria-busy="String(loading)"
    >
      <v-skeleton-loader
        v-if="chartState === 'loading'"
        type="image"
        height="320"
      />
      <div
        v-else-if="chartState === 'error'"
        class="activity-platform__message"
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
        v-else-if="chartState === 'empty'"
        class="activity-platform__message"
      >
        <v-icon class="mb-2" v-text="'mdi-chart-bar'" />
        <p class="mb-0">{{ $t('activity.empty') }}</p>
      </div>
      <activity-chart
        v-else
        :labels="labels"
        :datasets="datasets"
        :alternative="alternative"
        :caption="$t('activity.comparisonCaption')"
        :category-label="$t('activity.companyName')"
        :format-value="formatValue"
        :selected-index="chartSelected"
        @select="pick"
      />
    </v-card>
  </section>
</template>

<style lang="scss" scoped>
// The look of the Platform view's sections (activity-platform-view.vue).
.activity-platform {
  &__hint {
    margin: 0;
    font-size: 0.875rem;
    color: var(--gray-700);
  }

  &__chart {
    border-radius: 10px;
    box-shadow: none;
  }

  // The heading takes the room left and wraps its text; the metric keeps the
  // right end of the line, as the export of a list does.
  &__chart-header {
    display: flex;
    flex-wrap: wrap;
    align-items: flex-start;
    justify-content: space-between;
    gap: 16px;
    margin-bottom: 16px;
  }

  &__heading {
    flex: 1 1 320px;
    min-width: 0;
  }

  // On the line of the title: no room kept under it for a hint.
  &__comparison &__metric {
    min-width: 260px;
    margin-bottom: 0;
  }

  &__chart-body {
    padding: 20px;
  }

  &__title {
    margin: 0;
    font-size: 1.125rem;
    font-weight: 600;
    line-height: 1.4;
    color: var(--gray-900);
  }

  &__message {
    display: flex;
    flex-direction: column;
    align-items: center;
    justify-content: center;
    min-height: 200px;
    padding: 24px 16px;
    text-align: center;
    color: var(--gray-700);
  }
}
</style>
