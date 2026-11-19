<script>
import ActivityMetricIcon from '~/components/activity/activity-metric-icon.vue';
import { METRICS, formatCount, latestOf, totalOf } from '~/helpers/activity.js';

// The four KPIs of the Company view: the emails and custom blocks created over
// the period, the users active in the current month (not a sum: a user active
// in three months is one user) and the templates available now (a super admin
// adds them: no period).
export default {
  name: 'ActivityKpis',
  components: { ActivityMetricIcon },
  props: {
    months: { type: Array, default: () => [] },
    period: { type: Number, required: true },
    loading: { type: Boolean, default: false },
    error: { type: Boolean, default: false },
    // The templates available to the company now.
    templatesAvailable: { type: Number, default: 0 },
    // Under the active users: since when sign-ins are recorded.
    activeUsersNote: { type: String, default: '' },
  },
  computed: {
    locale() {
      return this.$i18n.locale;
    },
    // A failed load shows a dash: say "unavailable" to assistive tech.
    valueLabel() {
      return this.error ? this.$t('activity.unavailable') : null;
    },
    periodLabel() {
      return this.$t('activity.kpiPeriod', { count: this.period });
    },
    cards() {
      // The two key figures first, then the secondary ones: the DOM order is
      // the reading order.
      return [
        {
          key: 'emails',
          label: this.$t('activity.emailsCreated'),
          primary: true,
          figure: totalOf,
        },
        {
          key: 'customBlocks',
          label: this.$t('activity.customBlocksCreated'),
          primary: true,
          figure: totalOf,
        },
        {
          key: 'activeUsers',
          label: this.$t('activity.activeUsers'),
          caption: this.$t('activity.kpiLastMonth'),
          note: this.activeUsersNote,
          figure: latestOf,
        },
        {
          key: 'templates',
          label: this.$t('activity.templatesAvailable'),
          caption: this.$t('activity.kpiNow'),
          figure: () => this.templatesAvailable,
        },
      ].map(({ figure, caption, note, ...card }) => ({
        ...card,
        caption: caption || this.periodLabel,
        note: this.error || this.loading ? '' : note,
        style: {
          borderTopColor: `var(--v-${METRICS[card.key].color}-base)`,
        },
        value: this.error
          ? '–'
          : formatCount(figure(this.months, card.key), this.locale),
      }));
    },
  },
};
</script>

<template>
  <div class="activity-kpis">
    <v-card
      v-for="card in cards"
      :key="card.key"
      outlined
      class="activity-kpi"
      :class="{ 'activity-kpi--primary': card.primary }"
      :style="card.style"
    >
      <v-skeleton-loader v-if="loading" type="heading, text" />
      <dl v-else class="activity-kpi__body">
        <dt class="activity-kpi__label">
          <activity-metric-icon
            :metric="card.key"
            :size="card.primary ? 44 : 32"
          />
          <span>{{ card.label }}</span>
        </dt>
        <dd class="activity-kpi__value">
          <span :aria-label="valueLabel">{{ card.value }}</span>
        </dd>
        <dd class="activity-kpi__caption">{{ card.caption }}</dd>
        <dd v-if="card.note" class="activity-kpi__note">
          <v-icon x-small class="mr-1" v-text="'mdi-information-outline'" />
          <span>{{ card.note }}</span>
        </dd>
      </dl>
    </v-card>
  </div>
</template>

<style lang="scss" scoped>
.activity-kpis {
  display: grid;
  // Two columns, down to the phone: the two key figures on the first row,
  // the secondary ones under them.
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 16px;
  margin-bottom: 24px;
}

@media (max-width: 600px) {
  .activity-kpis {
    grid-template-columns: 1fr;
  }
}

.activity-kpi {
  height: 100%;
  border-radius: 10px;
  border-top: 4px solid;

  &__body {
    margin: 0;
    padding: 20px;
  }

  &__label {
    display: flex;
    align-items: center;
    gap: 12px;
    margin: 0;
    font-size: 0.875rem;
    font-weight: 500;
    color: var(--gray-800);
  }

  &__value {
    margin: 8px 0 4px;
    font-size: 1.5rem;
    font-weight: 600;
    line-height: 1.2;
    color: var(--gray-900);
  }

  // The key figures: a bigger figure, a stronger rule on top.
  &--primary {
    border-top-width: 6px;

    .activity-kpi__value {
      font-size: 2.75rem;
    }

    .activity-kpi__label {
      font-size: 1rem;
    }
  }

  &__note {
    display: flex;
    align-items: center;
    margin: 12px 0 0;
    padding-top: 12px;
    border-top: 1px solid var(--gray-200);
    font-size: 0.75rem;
    color: var(--gray-800);
  }

  &__caption {
    margin: 0;
    font-size: 0.75rem;
    color: var(--gray-800);
  }
}
</style>
