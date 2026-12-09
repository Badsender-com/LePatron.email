<script>
import { mapGetters } from 'vuex';
import mixinPageTitle from '~/helpers/mixins/mixin-page-title.js';
import * as acls from '~/helpers/pages-acls.js';
import { activityCompanySummary } from '~/helpers/api-routes.js';
import { CAN, USER } from '~/store/user.js';
import { CAPABILITIES } from '../../../shared/access/roles.js';
import {
  PRESETS,
  formatMonth,
  isSingleMonth,
  periodOfPreset,
  periodRangeText,
  rowsInPeriod,
  METRICS,
  activityViewOf,
  historyNote,
  toggleMonth,
} from '~/helpers/activity.js';
import {
  PERIOD_KEYS,
  periodFromQuery,
  periodToQuery,
  sameQuery,
  withFilters,
} from '~/helpers/activity-query.js';
import BsPageHeader from '~/components/layout/bs-page-header.vue';
import BsSelect from '~/components/form/bs-select.vue';
import ActivityInfoTip from '~/components/activity/activity-info-tip.vue';
import ActivityPeriodPicker from '~/components/activity/activity-period-picker.vue';
import ActivityFreshness from './__partials/activity-freshness.vue';
import ActivityKpis from './__partials/activity-kpis.vue';
import ActivityMonthlyChart from './__partials/activity-monthly-chart.vue';
import ActivitySummaryTable from './__partials/activity-summary-table.vue';
import ActivityCustomBlocksList from './__partials/activity-custom-blocks-list.vue';
import ActivityEspExportsList from './__partials/activity-esp-exports-list.vue';
import ActivityLogsList from './__partials/activity-logs-list.vue';
import ActivityPlatformView from './__partials/activity-platform-view.vue';

// The Activity page (epic #1642, ADR 0030). A super admin (and the bootstrap
// account) opens the Platform view, every company from the rollups, whatever
// their selected company; one row of it opens the Company view of that company
// (`?companyId=`). A company admin and a tech admin open the Company view of
// their own company, read live.
export default {
  name: 'PageActivity',
  components: {
    BsPageHeader,
    BsSelect,
    ActivityFreshness,
    ActivityInfoTip,
    ActivityPeriodPicker,
    ActivityKpis,
    ActivityMonthlyChart,
    ActivitySummaryTable,
    ActivityCustomBlocksList,
    ActivityEspExportsList,
    ActivityLogsList,
    ActivityPlatformView,
  },
  mixins: [mixinPageTitle],
  layout: 'default',
  // Under the settings navigation: keeps that section active on a fresh load.
  meta: { acl: acls.ACL_ACTIVITY_READ, sidebarModule: 'settings' },
  data() {
    return {
      // The shortcut and the months it stands for. Kept here, above both views,
      // and in the address, so that going to a company and back, or a reload,
      // keeps it.
      period: periodFromQuery(this.$route.query),
      // The rows the server sent: the months of the period.
      months: [],
      // For a period of one month: its emails by day, else null.
      days: null,
      // Why a custom range was not taken, under the filters.
      periodProblem: '',
      // The first month that holds an email, a block or a comment, or none.
      firstMonth: null,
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
      // How fresh the Platform view's figures are, shown in the header.
      freshness: null,
    };
  },
  head() {
    return { title: this.title };
  },
  computed: {
    // The polite announcement of a change of figures, for a screen reader.
    statusMessage() {
      if (this.loading) return this.$t('activity.loading');
      return this.failed ? '' : this.$t('activity.updated');
    },
    ...mapGetters(USER, { can: CAN }),
    title() {
      return this.$t('activity.title');
    },
    // Back to the Platform view with the filters it had.
    platformRoute() {
      const query = { ...this.$route.query };
      delete query.companyId;
      return { path: '/activity', query };
    },
    // The company a super admin narrowed the page to, by the link of a row of
    // the Platform view. Anyone else is scoped by the server to their own.
    queryCompanyId() {
      const { companyId } = this.$route.query;
      return typeof companyId === 'string' ? companyId : '';
    },
    // The Platform view is the default of whoever holds
    // `activity.read-platform`, until they name a company.
    view() {
      const first = activityViewOf(this.can);
      return first === 'platform' && this.queryCompanyId ? 'company' : first;
    },
    companyId() {
      return this.view === 'company' &&
        this.can(CAPABILITIES.ACTIVITY_READ_PLATFORM)
        ? this.queryCompanyId
        : undefined;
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
    // The rows of the period: the table and the KPIs.
    periodMonths() {
      return rowsInPeriod(this.months, this.period);
    },
    shownPeriod() {
      const rows = this.periodMonths;
      return rows.length
        ? { from: rows[0].month, to: rows[rows.length - 1].month }
        : this.period;
    },
    // A period of one month is drawn by day (the server sends its days).
    dailyChart() {
      return isSingleMonth(this.period) && Array.isArray(this.days);
    },
    periodLabel() {
      return this.period.preset === PRESETS.CURRENT
        ? this.$t('activity.periodThisMonth')
        : periodRangeText(
            this.shownPeriod.from,
            this.shownPeriod.to,
            this.$i18n.locale
          );
    },
    // The active users are the last month's: said, never summed.
    lastMonthText() {
      return formatMonth(this.shownPeriod.to, this.$i18n.locale);
    },
  },
  watch: {
    period(period) {
      this.writePeriod(period);
      this.load();
    },
    // The address changed under the page (the back button, the menu's plain
    // `/activity`): the period follows it.
    '$route.query'(query) {
      const period = periodFromQuery(query);
      if (!sameQuery(periodToQuery(period), periodToQuery(this.period))) {
        this.period = period;
      }
    },
    templateId: 'load',
    // Another company has other templates: start again from all of them.
    companyId() {
      this.selectedMonth = '';
      if (this.templateId) this.templateId = '';
      else this.load();
    },
    // Back from a company to the Platform view and into another one.
    view(view) {
      if (view === 'company') this.load();
    },
  },
  mounted() {
    this.load();
  },
  methods: {
    // The period in the address, replaced rather than pushed: the back button
    // goes to the previous page, not through every period tried.
    writePeriod(period) {
      const query = withFilters(
        this.$route.query,
        PERIOD_KEYS,
        periodToQuery(period)
      );
      if (sameQuery(query, this.$route.query)) return;
      this.$router.replace({ query }).catch(() => {});
    },
    // The refresh of the header recomputes the Platform view's figures.
    refreshPlatform() {
      if (this.$refs.platform) this.$refs.platform.refresh();
    },
    // `Since the start` of another company starts elsewhere: once the first
    // month of the one on screen is known, the period follows it.
    followFirstMonth() {
      if (this.period.preset !== PRESETS.ALL) return;
      const next = periodOfPreset(PRESETS.ALL, undefined, this.firstMonth);
      if (next.from !== this.period.from) this.period = next;
    },
    // The chart and the table pick a month the same way: a month with emails
    // opens in its row, the same month again closes it.
    selectMonth(month) {
      const picked = toggleMonth(this.selectedMonth, month, this.periodMonths);
      if (picked === this.selectedMonth) return;
      this.selectedMonth = picked;
      if (!picked) return;
      // The row is the toggle's: bring it into view, unless it already is
      // (comparing bars must not throw the chart away), and give it the focus.
      this.$nextTick(() => {
        const toggle = document.getElementById(`activity-month-${picked}`);
        if (!toggle) return;
        const reduced =
          window.matchMedia &&
          window.matchMedia('(prefers-reduced-motion: reduce)').matches;
        const { top, bottom } = toggle.getBoundingClientRect();
        if (!(top >= 0 && window.innerHeight >= bottom)) {
          toggle.scrollIntoView({
            block: 'start',
            behavior: reduced ? 'auto' : 'smooth',
          });
        }
        toggle.focus({ preventScroll: true });
      });
    },
    async load() {
      // The Platform view loads its own figures.
      if (this.view !== 'company') return;
      const request = ++this.requestCount;
      this.loading = true;
      this.failed = false;
      try {
        const { from, to } = this.period;
        const params = { from, to };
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
        this.days = Array.isArray(summary.days) ? summary.days : null;
        this.firstMonth = summary.firstMonth || null;
        this.historyStartsOn = summary.activeUsersHistoryStartsOn || null;
        this.followFirstMonth();
        this.templatesAvailable = summary.templatesAvailable || 0;
        this.templateOptions = summary.templateOptions || [];
        // A shorter period can leave the picked month out of the table.
        if (
          !this.periodMonths.some(({ month }) => month === this.selectedMonth)
        ) {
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
  <div class="activity-page">
    <bs-page-header
      :show-mobile-menu="true"
      @toggle-mobile-menu="$root.$emit('toggle-mobile-menu')"
    >
      <template #title>{{ title }}</template>
      <!-- The date of the Platform view's figures and their refresh, next to
           the title: discreet, no block of its own. -->
      <template v-if="view === 'platform' && freshness" #badge>
        <activity-freshness v-bind="freshness" @refresh="refreshPlatform" />
      </template>
    </bs-page-header>
    <v-container fluid>
      <activity-platform-view
        v-if="view === 'platform'"
        ref="platform"
        :period="period"
        @period="period = $event"
        @freshness="freshness = $event"
      />
      <template v-else>
        <p class="bs-visually-hidden" role="status" aria-live="polite">
          {{ statusMessage }}
        </p>
        <p v-if="companyId" class="activity-intro">
          <v-btn text small class="activity-back" :to="platformRoute">
            <v-icon small left v-text="'mdi-arrow-left'" />
            {{ $t('activity.backToPlatform') }}
          </v-btn>
        </p>
        <p class="activity-intro">{{ $t('activity.subtitle') }}</p>
        <!-- Plain fields on one line, right above the KPI cards: no panel,
             the labels above the fields (bs-select). -->
        <section class="activity-filters" :aria-label="$t('activity.filters')">
          <div class="activity-filters__row">
            <activity-period-picker
              v-model="period"
              :first-month="firstMonth"
              @problem="periodProblem = $event"
            />
            <div class="activity-filters__group">
              <bs-select
                v-model="templateId"
                class="activity-filters__field"
                :items="templateItems"
                :label="$t('activity.template')"
                item-value="value"
                item-text="text"
                dense
              />
              <activity-info-tip
                class="activity-filters__tip"
                :text="$t('activity.templateFilterHint')"
                :label="
                  $t('activity.aboutInfo', { name: $t('activity.template') })
                "
              />
            </div>
          </div>
          <!-- A range the page cannot take is said under the row. -->
          <p v-if="periodProblem" class="activity-filters__note" role="alert">
            <v-icon x-small class="mr-1" v-text="'mdi-alert-circle-outline'" />
            {{ periodProblem }}
          </p>
        </section>
        <activity-kpis
          :months="periodMonths"
          :period-label="periodLabel"
          :last-month="lastMonthText"
          :loading="loading"
          :error="failed"
          :templates-available="templatesAvailable"
          :active-users-note="activeUsersNote"
          :active-users-help="$t('activity.activeUsersHelp')"
        />
        <div class="activity-charts">
          <activity-monthly-chart
            :months="periodMonths"
            :days="dailyChart ? days : null"
            :day-month="shownPeriod.to"
            :category-label="dailyChart ? $t('activity.day') : ''"
            :series="emailsSeries"
            :title="
              dailyChart
                ? $t('activity.chartTitleDaily')
                : $t('activity.chartTitle')
            "
            :hint="
              dailyChart
                ? $t('activity.chartHintDaily')
                : $t('activity.chartHint')
            "
            :caption="
              dailyChart
                ? $t('activity.tableCaptionDaily')
                : $t('activity.tableCaption')
            "
            metric="emails"
            :selected-month="selectedMonth"
            :company-id="companyId || ''"
            :template-id="templateId"
            :loading="loading"
            :error="failed"
            @select="selectMonth"
            @retry="load"
          />
        </div>
        <div class="activity-sections">
          <activity-summary-table
            :months="periodMonths"
            :selected-month="selectedMonth"
            :company-id="companyId || ''"
            :template-id="templateId"
            :loading="loading"
            :error="failed"
            @select="selectMonth"
            @retry="load"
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

// The fields of the row, with no panel around them: the select's own 16px
// margin and this one make the 24px above the KPI cards.
.activity-filters {
  margin-bottom: 8px;

  &__row {
    display: flex;
    flex-wrap: wrap;
    align-items: flex-start;
    gap: 0 16px;
  }

  // A field and the info icon that explains it, level with the field.
  &__group {
    display: flex;
    align-items: flex-end;
    gap: 0 4px;

    @media (max-width: 600px) {
      flex-basis: 100%;
    }
  }

  // Centred on the 40px field, above the select's 16px margin.
  &__tip {
    margin-bottom: 24px;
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
    margin: 0 0 16px;
    font-size: 0.75rem;
    color: var(--danger-ink);
  }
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
</style>

<style lang="scss">
// The focus ring of the app on the buttons of the page, which Vuetify only
// marks with a faint overlay.
.activity-page {
  .v-btn:focus-visible {
    outline: 2px solid var(--v-accent-base);
    outline-offset: 1px;
  }
}
</style>
