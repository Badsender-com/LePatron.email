<script>
import ActivityMetricIcon from '~/components/activity/activity-metric-icon.vue';
import { METRICS, formatCount, latestOf, totalOf } from '~/helpers/activity.js';

// The four KPIs of the Company view: the emails and custom blocks created over
// the period, the users active in the current month (not a sum: a user active
// in three months is one user) and the templates available now (a super admin
// adds them: no period).
const NOTE_ID = 'activity-kpis-note';

export default {
  name: 'ActivityKpis',
  components: { ActivityMetricIcon },
  props: {
    months: { type: Array, default: () => [] },
    // The period in words: the caption of the figures it totals.
    periodLabel: { type: String, required: true },
    // The last month of the period in words: the active users are its figure.
    lastMonth: { type: String, default: '' },
    loading: { type: Boolean, default: false },
    error: { type: Boolean, default: false },
    // The templates available to the company now.
    templatesAvailable: { type: Number, default: 0 },
    // Under the active users: since when sign-ins are recorded.
    activeUsersNote: { type: String, default: '' },
    // Under the cards too: what an active user is.
    activeUsersHelp: { type: String, default: '' },
  },
  computed: {
    locale() {
      return this.$i18n.locale;
    },
    // A failed load shows a dash: say "unavailable" to assistive tech.
    valueLabel() {
      return this.error ? this.$t('activity.unavailable') : null;
    },
    // Since when sign-ins are recorded: under the cards, so that no card is
    // taller than the others. Nothing while the figures are not there.
    footnote() {
      return this.error || this.loading ? '' : this.activeUsersNote;
    },
    helpNote() {
      return this.error || this.loading ? '' : this.activeUsersHelp;
    },
    hasNotes() {
      return !!(this.footnote || this.helpNote);
    },
    cards() {
      // The two key figures first, then the secondary ones: the DOM order is
      // the reading order, and the four cards are the same size.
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
          caption: this.$t('activity.kpiActiveUsersIn', {
            month: this.lastMonth,
          }),
          figure: latestOf,
        },
        {
          key: 'templates',
          label: this.$t('activity.templatesAvailable'),
          caption: this.$t('activity.kpiNow'),
          figure: () => this.templatesAvailable,
        },
      ].map(({ figure, caption, ...card }) => ({
        ...card,
        describedby:
          card.key === 'activeUsers' && this.hasNotes ? NOTE_ID : null,
        caption: caption || this.periodLabel,
        style: {
          borderTopColor: METRICS[card.key].color,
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
    <div class="activity-kpis__grid">
      <v-card
        v-for="card in cards"
        :key="card.key"
        outlined
        class="activity-kpi"
        :class="{ 'activity-kpi--primary': card.primary }"
        :style="card.style"
        :aria-describedby="card.describedby"
      >
        <v-skeleton-loader v-if="loading" type="heading, text" />
        <dl v-else class="activity-kpi__body">
          <dt class="activity-kpi__label">
            <activity-metric-icon :metric="card.key" :size="32" />
            <span>{{ card.label }}</span>
          </dt>
          <dd class="activity-kpi__value">
            <span
              v-if="valueLabel"
              class="bs-visually-hidden"
              v-text="valueLabel"
            />
            <span
              :aria-hidden="valueLabel ? 'true' : null"
              v-text="card.value"
            />
          </dd>
          <dd class="activity-kpi__caption">{{ card.caption }}</dd>
        </dl>
      </v-card>
    </div>
    <!-- What an active user is, then since when sign-ins are recorded: tied to
         the card by `aria-describedby`. -->
    <div v-if="hasNotes" id="activity-kpis-note">
      <p v-if="helpNote" class="activity-kpis__note">
        <v-icon x-small class="mr-1" v-text="'mdi-information-outline'" />
        <span>{{ helpNote }}</span>
      </p>
      <p v-if="footnote" class="activity-kpis__note">
        <v-icon x-small class="mr-1" v-text="'mdi-information-outline'" />
        <span>{{ footnote }}</span>
      </p>
    </div>
  </div>
</template>

<style lang="scss" scoped>
.activity-kpis {
  margin-bottom: 24px;

  // Four equal columns on one row: each card is as tall as its content, and
  // the row as tall as the tallest, so none is padded with emptiness.
  &__grid {
    display: grid;
    grid-template-columns: repeat(4, minmax(0, 1fr));
    align-items: stretch;
    gap: 16px;
  }

  &__note {
    display: flex;
    align-items: center;
    margin: 12px 0 0;
    font-size: 0.75rem;
    color: var(--gray-800);
  }
}

// Tablet: two by two.
@media (max-width: 1263px) {
  .activity-kpis__grid {
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }
}

@media (max-width: 600px) {
  .activity-kpis__grid {
    grid-template-columns: 1fr;
  }
}

.activity-kpi {
  border-radius: 10px;
  border-top: 4px solid;

  &__body {
    margin: 0;
    padding: 16px 20px;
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
    font-size: 2rem;
    font-weight: 600;
    line-height: 1.2;
    color: var(--gray-900);
  }

  // The key figures: the same card, a bolder figure.
  &--primary &__value {
    font-weight: 700;
  }

  &__caption {
    margin: 0;
    font-size: 0.75rem;
    color: var(--gray-800);
  }
}
</style>
