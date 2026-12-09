<script>
import BsDataTable from '~/components/data-table/bs-data-table.vue';
import ActivityEmailsList from './activity-emails-list.vue';
import {
  MONTHS_PER_STEP,
  formatCount,
  formatMonth,
  nextStep,
  sectionState,
  summaryRows,
  visibleRows,
} from '~/helpers/activity.js';

// The summary table: one row per month of the period, newest first, with the
// figures of the summary. A month with emails opens the list of the emails
// created in it, in place under the row, by its button (reachable with the
// keyboard) or by the row. One month is open at a time. A long period (since
// the start can hold ten years) is folded: the latest 12 months first, then a
// button adds 12 earlier ones at each step; the open month is always shown.
export default {
  name: 'ActivitySummaryTable',
  components: { BsDataTable, ActivityEmailsList },
  props: {
    months: { type: Array, default: () => [] },
    selectedMonth: { type: String, default: '' },
    // What the emails under a month are asked: the company a super admin
    // reads, and the template filter of the page.
    companyId: { type: String, default: '' },
    templateId: { type: String, default: '' },
    loading: { type: Boolean, default: false },
    error: { type: Boolean, default: false },
  },
  data: () => ({
    // How many months are asked: the table starts folded and grows by steps.
    shown: MONTHS_PER_STEP,
    // What the last step said, for a screen reader.
    announcement: '',
  }),
  computed: {
    // A new period starts folded again: the key changes with its bounds.
    periodKey() {
      const { length } = this.months;
      return length ? `${this.months[0].month}:${length}` : '';
    },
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
    allRows() {
      return summaryRows(this.months);
    },
    rows() {
      return visibleRows(
        this.allRows,
        this.shown,
        this.selectedMonth
      ).map((row) => ({ ...row, id: row.month }));
    },
    step() {
      return nextStep(this.allRows.length, this.rows.length);
    },
    hidden() {
      return this.step.hidden;
    },
    // A failed load shows no row, so offers no earlier one (the error state
    // of sectionState: loaded and failed).
    hasHidden() {
      const failed = !this.loading && Boolean(this.error);
      return !failed && this.hidden > 0;
    },
    shownText() {
      return this.$t('activity.earlierShown', {
        shown: this.rows.length,
        total: this.allRows.length,
      });
    },
    // The row that is open: the one of the picked month.
    expanded() {
      return this.rows.filter(({ month }) => month === this.selectedMonth);
    },
    headers() {
      return [
        {
          text: this.$t('activity.month'),
          value: 'month',
          sortable: false,
        },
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
  watch: {
    periodKey() {
      this.shown = MONTHS_PER_STEP;
      this.announcement = '';
    },
  },
  methods: {
    // Adds the next 12 months. The button stays where it is (the focus stays
    // on it); when it goes, the first month added takes the focus, and the
    // announcement says how many months are shown.
    showEarlier() {
      const first = this.rows.length;
      this.shown = this.rows.length + this.step.count;
      this.announcement = this.$t('activity.earlierShown', {
        shown: this.rows.length,
        total: this.allRows.length,
      });
      if (this.hidden > 0) return;
      this.$nextTick(() => {
        const month = this.allRows[first] && this.allRows[first].month;
        const toggle =
          month && document.getElementById(`activity-month-${month}`);
        if (toggle) toggle.focus();
        else if (this.$refs.more && this.$refs.more.$el)
          this.$refs.more.$el.focus();
      });
    },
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
      if (!row || !this.canToggle(row)) return;
      this.$emit('select', row.month);
    },
    // A month with no email opens nothing, but one the template filter has
    // emptied while it was open can still be closed.
    canToggle(row) {
      return !!row.emails || row.month === this.selectedMonth;
    },
    rowClass(row) {
      if (row.month === this.selectedMonth) return 'v-data-table__selected';
      return this.canToggle(row) ? '' : 'activity-summary__row--idle';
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
      single-expand
      :expanded="expanded"
      :item-class="rowClass"
      :empty-message="$t('activity.empty')"
      clickable
      :aria-label="$t('activity.summaryCaption')"
      class="activity-summary__table"
      @click:row="toggleMonth($event)"
    >
      <template #item.month="{ item }">
        <v-btn
          v-if="canToggle(item)"
          :id="`activity-month-${item.month}`"
          text
          small
          class="activity-summary__month"
          :aria-label="$t('activity.viewEmails', { month: monthText(item) })"
          :aria-expanded="String(item.month === selectedMonth)"
          :aria-controls="
            item.month === selectedMonth
              ? `activity-month-region-${item.month}`
              : null
          "
          @click.stop="toggleMonth(item)"
        >
          <v-icon
            small
            left
            aria-hidden="true"
            class="activity-summary__chevron"
            v-text="'mdi-chevron-right'"
          />
          {{ monthText(item) }}
        </v-btn>
        <span v-else class="text--secondary">{{ monthText(item) }}</span>
      </template>
      <!-- The emails of the month, in place, as a child of its row. -->
      <template #expanded-item="{ headers: columns, item }">
        <td :colspan="columns.length" class="activity-summary__nested">
          <activity-emails-list
            :month="item.month"
            :company-id="companyId"
            :template-id="templateId"
          />
        </td>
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
    <div v-if="hasHidden" class="activity-summary__steps">
      <v-btn
        ref="more"
        outlined
        color="primary"
        class="activity-summary__more"
        @click="showEarlier"
      >
        {{ $t('activity.showEarlier', { count: step.count }) }}
      </v-btn>
      <span class="activity-summary__remaining">{{ shownText }}</span>
    </div>
    <p class="bs-visually-hidden" role="status" aria-live="polite">
      {{ announcement }}
    </p>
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

  // The detail of a month goes on under its row, as the rows of the table do:
  // no shadow, no slab, no frame. The look of the rows, the header and the
  // open month is the one of the data table. Under the class of the table, to
  // be more specific than the rules of Vuetify and of the data table.
  &__table {
    ::v-deep tr.v-data-table__expanded__content,
    ::v-deep tr.v-data-table__expanded__content:hover {
      box-shadow: none !important;
      background: transparent !important;
    }

    ::v-deep tbody td.activity-summary__nested {
      height: auto !important;
      padding: 0 !important;
      box-shadow: none !important;
      // Closes the detail: a line a bit stronger than the row dividers.
      border-bottom: 1px solid var(--gray-400) !important;
    }

    // Nothing under an open month is a link.
    ::v-deep tr.v-data-table__expanded__content,
    ::v-deep tr.v-data-table__expanded__content tr {
      cursor: default;
    }

    // The figures line up under their header, digit under digit.
    ::v-deep th.text-right,
    ::v-deep td.text-right {
      text-align: right;
      font-variant-numeric: tabular-nums;
    }
  }

  // The chevron turns down while the month is open.
  &__month[aria-expanded='true'] &__chevron {
    transform: rotate(90deg);
  }

  // A plain text button: the chevron and the month. Quiet at rest and open,
  // a clear outline for the keyboard only. Under the class of the table, to
  // win over the overlay rules of Vuetify whatever the order of the sheets.
  &__month {
    margin-left: -13px;
    text-transform: none;
    letter-spacing: normal;
    font-weight: 500;
  }

  &__table ::v-deep .activity-summary__month {
    &:focus::before {
      opacity: 0;
    }

    &:hover::before {
      opacity: 0.06;
    }

    &:focus-visible {
      // As the row actions menu (bs-row-actions.vue).
      outline: 2px solid var(--v-accent-base);
      outline-offset: 1px;
    }
  }

  // The button that adds earlier months, and how many are shown.
  &__steps {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: 8px 16px;
    margin-top: 16px;
  }

  &__more {
    text-transform: none;
    letter-spacing: normal;
  }

  &__remaining {
    font-size: 0.875rem;
    color: var(--gray-700);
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
