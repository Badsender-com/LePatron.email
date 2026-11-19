<script>
import BsDataTable from '~/components/data-table/bs-data-table.vue';
import {
  formatCount,
  formatMonth,
  sectionState,
  summaryRows,
} from '~/helpers/activity.js';

// The summary table: one row per month of the period, newest first, with the
// figures of the summary. A month with emails opens the list of the emails
// created in it, by its button (reachable with the keyboard) or by its row.
export default {
  name: 'ActivitySummaryTable',
  components: { BsDataTable },
  props: {
    months: { type: Array, default: () => [] },
    selectedMonth: { type: String, default: '' },
    loading: { type: Boolean, default: false },
    error: { type: Boolean, default: false },
  },
  computed: {
    locale() {
      return this.$i18n.locale;
    },
    state() {
      return sectionState({
        loading: this.loading,
        error: this.error,
        items: this.months,
      });
    },
    rows() {
      return summaryRows(this.months).map((row) => ({
        ...row,
        id: row.month,
      }));
    },
    headers() {
      return [
        { text: this.$t('activity.month'), value: 'month', sortable: false },
        {
          text: this.$t('activity.emailsCreated'),
          value: 'emails',
          align: 'right',
          sortable: false,
        },
        {
          text: this.$t('activity.customBlocksCreated'),
          value: 'customBlocks',
          align: 'right',
          sortable: false,
        },
        {
          text: this.$t('activity.activeUsers'),
          value: 'activeUsers',
          align: 'right',
          sortable: false,
        },
      ];
    },
  },
  methods: {
    monthText(row) {
      return formatMonth(row.month, this.locale);
    },
    formatValue(value) {
      return formatCount(value, this.locale);
    },
    // The month of the row, for the page to pick it, or to put it away when
    // it is the one picked. The button stops its click: the row would pick the
    // month a second time.
    toggleMonth(row) {
      if (!row || !row.emails) return;
      this.$emit('select', row.month);
    },
    rowClass(row) {
      if (row.month === this.selectedMonth) return 'v-data-table__selected';
      return row.emails ? '' : 'activity-summary__row--idle';
    },
  },
};
</script>

<template>
  <section class="activity-summary" :aria-busy="String(state === 'loading')">
    <header class="activity-summary__header">
      <h2 class="activity-summary__title">{{ $t('activity.summaryTitle') }}</h2>
      <p class="activity-summary__hint">{{ $t('activity.summaryHint') }}</p>
    </header>
    <div
      v-if="state === 'error'"
      class="activity-summary__message"
      role="alert"
    >
      <v-icon color="error" class="mb-2" v-text="'mdi-alert-circle-outline'" />
      <p class="mb-3">{{ $t('activity.error') }}</p>
      <v-btn outlined color="primary" @click="$emit('retry')">
        {{ $t('activity.retry') }}
      </v-btn>
    </div>
    <bs-data-table
      v-else
      :headers="headers"
      :items="rows"
      :loading="loading"
      :items-per-page="rows.length || 12"
      :mobile-breakpoint="0"
      :pagination-threshold="1000"
      :item-class="rowClass"
      :empty-message="$t('activity.empty')"
      clickable
      :aria-label="$t('activity.summaryCaption')"
      class="activity-summary__table"
      @click:row="toggleMonth($event)"
    >
      <template #item.month="{ item }">
        <v-btn
          v-if="item.emails"
          text
          small
          color="primary"
          class="activity-summary__month"
          :aria-label="$t('activity.viewEmails', { month: monthText(item) })"
          :aria-current="item.month === selectedMonth ? 'true' : null"
          :aria-expanded="String(item.month === selectedMonth)"
          @click.stop="toggleMonth(item)"
        >
          {{ monthText(item) }}
        </v-btn>
        <span v-else class="text--secondary">{{ monthText(item) }}</span>
      </template>
      <template #item.emails="{ item }">
        {{ formatValue(item.emails) }}
      </template>
      <template #item.customBlocks="{ item }">
        {{ formatValue(item.customBlocks) }}
      </template>
      <template #item.activeUsers="{ item }">
        {{ formatValue(item.activeUsers) }}
      </template>
    </bs-data-table>
  </section>
</template>

<style lang="scss" scoped>
.activity-summary {
  &__header {
    margin-bottom: 16px;
  }

  &__title {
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

  // A month with no email opens nothing: no pointer.
  ::v-deep tbody tr.activity-summary__row--idle {
    cursor: default;
  }

  &__month {
    margin-left: -13px;
    text-transform: none;
    letter-spacing: normal;
    font-weight: 500;
  }

  &__message {
    display: flex;
    flex-direction: column;
    align-items: center;
    padding: 48px 16px;
    text-align: center;
    color: var(--gray-700);
    border: 1px solid var(--gray-300);
    border-radius: 8px;
  }
}
</style>
