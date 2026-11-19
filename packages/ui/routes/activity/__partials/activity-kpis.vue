<script>
import { formatCount, totalOf } from '~/helpers/activity.js';

// The two KPIs of the Company view: what was created over the period.
export default {
  name: 'ActivityKpis',
  props: {
    months: { type: Array, default: () => [] },
    period: { type: Number, required: true },
    loading: { type: Boolean, default: false },
    error: { type: Boolean, default: false },
  },
  computed: {
    locale() {
      return this.$i18n.locale;
    },
    periodLabel() {
      return this.$t('activity.kpiPeriod', { count: this.period });
    },
    cards() {
      return [
        {
          key: 'emails',
          label: this.$t('activity.emailsCreated'),
          color: 'accent',
        },
        {
          key: 'templates',
          label: this.$t('activity.templatesCreated'),
          color: 'secondary',
        },
      ].map((card) => ({
        ...card,
        style: { borderTopColor: `var(--v-${card.color}-base)` },
        value: this.error
          ? '–'
          : formatCount(totalOf(this.months, card.key), this.locale),
      }));
    },
  },
};
</script>

<template>
  <v-row class="mb-2">
    <v-col v-for="card in cards" :key="card.key" cols="12" sm="6">
      <v-card outlined class="activity-kpi" :style="card.style">
        <v-skeleton-loader v-if="loading" type="heading, text" />
        <v-card-text v-else>
          <div class="text-body-2 text--secondary">{{ card.label }}</div>
          <div class="activity-kpi__value text-h4 my-1">{{ card.value }}</div>
          <div class="text-caption text--secondary">{{ periodLabel }}</div>
        </v-card-text>
      </v-card>
    </v-col>
  </v-row>
</template>

<style scoped>
.activity-kpi {
  border-top: 4px solid;
}
</style>
