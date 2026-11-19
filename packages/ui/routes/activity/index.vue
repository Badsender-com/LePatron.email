<script>
import { mapGetters } from 'vuex';
import mixinPageTitle from '~/helpers/mixins/mixin-page-title.js';
import * as acls from '~/helpers/pages-acls.js';
import { activityCompanySummary } from '~/helpers/api-routes.js';
import { CAN, SELECTED_GROUP, USER } from '~/store/user.js';
import {
  DEFAULT_PERIOD,
  METRICS,
  PERIOD_OPTIONS,
  activityViewOf,
  historyNote,
  toggleMonth,
} from '~/helpers/activity.js';
import BsPageHeader from '~/components/layout/bs-page-header.vue';
import BsSelect from '~/components/form/bs-select.vue';
import ActivityKpis from './__partials/activity-kpis.vue';
import ActivityMonthlyChart from './__partials/activity-monthly-chart.vue';
import ActivitySummaryTable from './__partials/activity-summary-table.vue';
import ActivityEmailsList from './__partials/activity-emails-list.vue';
import ActivityCustomBlocksList from './__partials/activity-custom-blocks-list.vue';
import ActivityEspExportsList from './__partials/activity-esp-exports-list.vue';
import ActivityLogsList from './__partials/activity-logs-list.vue';

// The Activity page (epic #1642, ADR 0030). For now the Company view only:
// the figures of one company, read live. A company admin and a tech admin
// read their own; a super admin, until the Platform view ships, reads the
// company they selected.
export default {
  name: 'PageActivity',
  components: {
    BsPageHeader,
    BsSelect,
    ActivityKpis,
    ActivityMonthlyChart,
    ActivitySummaryTable,
    ActivityEmailsList,
    ActivityCustomBlocksList,
    ActivityEspExportsList,
    ActivityLogsList,
  },
  mixins: [mixinPageTitle],
  layout: 'default',
  // Under the settings navigation: keeps that section active on a fresh load.
  meta: { acl: acls.ACL_ACTIVITY_READ, sidebarModule: 'settings' },
  data: () => ({
    period: DEFAULT_PERIOD,
    periodOptions: PERIOD_OPTIONS,
    months: [],
    // The sign-in history starts on this day (a date string), or never.
    historyStartsOn: null,
    templatesAvailable: 0,
    templateOptions: [],
    // The template the custom blocks are narrowed to, '' for all.
    templateId: '',
    // The month whose emails are listed, 'YYYY-MM', or none.
    selectedMonth: '',
    loading: true,
    failed: false,
    // Answers of a request that is no longer the latest are dropped.
    requestCount: 0,
  }),
  head() {
    return { title: this.title };
  },
  computed: {
    ...mapGetters(USER, { can: CAN, selectedGroup: SELECTED_GROUP }),
    title() {
      return this.$t('activity.title');
    },
    view() {
      return activityViewOf(this.can);
    },
    // A super admin names the company they read; anyone else is scoped by
    // the server to their own.
    companyId() {
      return this.view === 'platform' ? this.selectedGroup?.id : undefined;
    },
    needsCompany() {
      return this.view === 'platform' && !this.companyId;
    },
    templateItems() {
      return [
        { value: '', text: this.$t('activity.allTemplates') },
        ...this.templateOptions.map(({ id, name }) => ({
          value: id,
          text: name,
        })),
      ];
    },
    activeUsersNote() {
      // No note while the figures are not there: a failed load says nothing
      // of the history.
      if (this.loading || this.failed) return '';
      return (
        historyNote(this.historyStartsOn, this.$i18n.locale) ||
        this.$t('activity.noHistory')
      );
    },
    emailsSeries() {
      return [
        {
          key: 'emails',
          label: this.$t('activity.emailsCreated'),
          color: METRICS.emails.color,
        },
      ];
    },
    periodItems() {
      return this.periodOptions.map((count) => ({
        value: count,
        text: this.$t('activity.periodMonths', { count }),
      }));
    },
  },
  watch: {
    period: 'load',
    templateId: 'load',
    // Another company has other templates: start again from all of them.
    companyId() {
      this.selectedMonth = '';
      if (this.templateId) this.templateId = '';
      else this.load();
    },
  },
  mounted() {
    this.load();
  },
  methods: {
    // The chart and the table pick a month the same way: a month with emails
    // opens its list, the same month again puts it away.
    selectMonth(month) {
      const picked = toggleMonth(this.selectedMonth, month, this.months);
      if (picked === this.selectedMonth) return;
      if (!picked) {
        this.selectedMonth = '';
        return;
      }
      this.selectedMonth = picked;
      // The list opens below the table: bring it, and its title, into view.
      this.$nextTick(() => {
        const title = document.getElementById('activity-emails-title');
        if (title) {
          const reduced =
            window.matchMedia &&
            window.matchMedia('(prefers-reduced-motion: reduce)').matches;
          // Comparing months by their bars: do not throw the chart out of
          // view when the list is already on screen.
          const { top, bottom } = title.getBoundingClientRect();
          if (!(top >= 0 && window.innerHeight >= bottom)) {
            title.scrollIntoView({
              block: 'start',
              behavior: reduced ? 'auto' : 'smooth',
            });
          }
          title.setAttribute('tabindex', '-1');
          title.focus({ preventScroll: true });
        }
      });
    },
    closeEmails() {
      // The list goes, and the focus with it: give it back to the month
      // that opened it.
      const button = document.querySelector(
        '.activity-summary__month[aria-current="true"]'
      );
      this.selectedMonth = '';
      this.$nextTick(() => button && button.focus());
    },
    async load() {
      if (this.needsCompany) {
        this.loading = false;
        return;
      }
      const request = ++this.requestCount;
      this.loading = true;
      this.failed = false;
      try {
        const params = { months: this.period };
        if (this.companyId) params.companyId = this.companyId;
        if (this.templateId) params.templateId = this.templateId;
        const summary = await this.$axios.$get(activityCompanySummary(), {
          params,
        });
        if (request !== this.requestCount) return;
        // An answer that is not a summary is a failure, not an empty period.
        if (!summary || !Array.isArray(summary.months)) {
          throw new Error('Unexpected summary');
        }
        this.months = summary.months;
        this.historyStartsOn = summary.activeUsersHistoryStartsOn || null;
        this.templatesAvailable = summary.templatesAvailable || 0;
        this.templateOptions = summary.templateOptions || [];
        // A shorter period can leave the picked month out of the table.
        if (!this.months.some(({ month }) => month === this.selectedMonth)) {
          this.selectedMonth = '';
        }
      } catch (error) {
        if (request !== this.requestCount) return;
        this.failed = true;
      } finally {
        if (request === this.requestCount) this.loading = false;
      }
    },
  },
};
</script>

<template>
  <div>
    <bs-page-header
      :show-mobile-menu="true"
      @toggle-mobile-menu="$root.$emit('toggle-mobile-menu')"
    >
      <template #title>{{ title }}</template>
    </bs-page-header>
    <v-container fluid>
      <p class="activity-intro">{{ $t('activity.subtitle') }}</p>
      <v-alert v-if="needsCompany" type="info" outlined>
        {{ $t('activity.noCompany') }}
      </v-alert>
      <template v-else>
        <!-- The look of the filters of the email listing: a bordered panel,
             the labels above the fields (bs-select). -->
        <section class="activity-filters" :aria-label="$t('activity.filters')">
          <bs-select
            v-model="period"
            :items="periodItems"
            :label="$t('activity.period')"
            item-value="value"
            item-text="text"
            dense
          />
          <bs-select
            v-model="templateId"
            :items="templateItems"
            :label="$t('activity.template')"
            :hint="$t('activity.templateFilterHint')"
            item-value="value"
            item-text="text"
            dense
          />
        </section>
        <activity-kpis
          :months="months"
          :period="period"
          :loading="loading"
          :error="failed"
          :templates-available="templatesAvailable"
          :active-users-note="activeUsersNote"
        />
        <div class="activity-charts">
          <activity-monthly-chart
            :months="months"
            :series="emailsSeries"
            :title="$t('activity.chartTitle')"
            :hint="$t('activity.chartHint')"
            :caption="$t('activity.tableCaption')"
            metric="emails"
            :selected-month="selectedMonth"
            :loading="loading"
            :error="failed"
            @select="selectMonth"
            @retry="load"
          />
        </div>
        <div class="activity-sections">
          <activity-summary-table
            :months="months"
            :selected-month="selectedMonth"
            :loading="loading"
            :error="failed"
            @select="selectMonth"
            @retry="load"
          />
          <activity-emails-list
            v-if="selectedMonth"
            :key="selectedMonth"
            :month="selectedMonth"
            :company-id="companyId || ''"
            :template-id="templateId"
            @close="closeEmails"
          />
          <activity-custom-blocks-list
            :company-id="companyId || ''"
            :template-id="templateId"
          />
          <activity-esp-exports-list :company-id="companyId || ''" />
          <activity-logs-list :company-id="companyId || ''" />
        </div>
      </template>
    </v-container>
  </div>
</template>

<style lang="scss" scoped>
.activity-intro {
  margin: 0 0 24px;
  font-size: 0.875rem;
  color: var(--gray-700);
}

// The panel of the email listing's filters (mailings-filters.vue).
.activity-filters {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 360px));
  gap: 0 16px;
  align-items: start;
  margin-bottom: 24px;
  padding: 16px 16px 0;
  background: rgba(0, 0, 0, 0.02); // as the email listing's filters panel
  border: 1px solid var(--gray-300);
  border-radius: 10px;
}

.activity-charts {
  display: flex;
  flex-direction: column;
  gap: 24px;
}

.activity-sections {
  display: flex;
  flex-direction: column;
  gap: 32px;
  margin-top: 32px;
}

@media (max-width: 960px) {
  .activity-filters {
    grid-template-columns: 1fr;
  }
}
</style>
