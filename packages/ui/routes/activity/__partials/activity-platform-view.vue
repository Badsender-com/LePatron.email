<script>
import { mapGetters } from 'vuex';
import ActivityPeriodPicker from '~/components/activity/activity-period-picker.vue';
import ActivityChart from '~/components/activity/activity-chart.vue';
import ActivityExportLink from '~/components/activity/activity-export-link.vue';
import BsDataTable from '~/components/data-table/bs-data-table.vue';
import BsSelect from '~/components/form/bs-select.vue';
import { getRoleLabelKey } from '~/helpers/constants/roles.js';
import {
  groupStatusColor,
  groupStatusLabelKey,
} from '~/helpers/group-status.js';
import {
  activityPlatformRollupsRefresh,
  activityPlatformSummary,
  activityPlatformSummaryCsv,
  activityPlatformUsers,
  activityPlatformUsersCsv,
} from '~/helpers/api-routes.js';
import { CAN, USER } from '~/store/user.js';
import { CAPABILITIES } from '../../../../shared/access/roles.js';
import {
  COMPARISON_METRICS,
  ALL_COMPANIES,
  ALL_STATUSES,
  DEFAULT_PLATFORM_STATUSES,
  PRESETS,
  METRICS,
  PLATFORM_STATUS_OPTIONS,
  companyIdsOf,
  comparisonRows,
  formatCount,
  formatDateTime,
  formatMonth,
  periodOfPreset,
  periodRangeText,
  sectionState,
  selectCompanies,
  selectStatuses,
  statusSelectionOf,
  totalsAsMonths,
} from '~/helpers/activity.js';
import ActivityCursorList from './activity-cursor-list.vue';
import ActivityKpis from './activity-kpis.vue';

// The Platform view of the Activity page (epic #1642, ADR 0030): every company
// from the rollups, never from the live collections, so it is as fresh as
// `computedAt`. A super admin's page (and the bootstrap account's): the users
// list is theirs alone and is hidden from anyone who does not hold
// `activity.read-platform`, whatever the page does.
//
// One chart: the companies ranked on the metric chosen above it. A monthly
// chart per company would be as many charts as companies; the months are the
// Company view's, one click away on each row.
export default {
  name: 'ActivityPlatformView',
  components: {
    ActivityExportLink,
    ActivityChart,
    ActivityCursorList,
    ActivityKpis,
    ActivityPeriodPicker,
    BsDataTable,
    BsSelect,
  },
  props: {
    // { preset, from, to }: kept by the page, so that going to a company and
    // back keeps it.
    period: { type: Object, required: true },
  },
  data: () => ({
    // The active companies alone, until the status filter adds others; every
    // company, until the company filter names some.
    filters: {
      statuses: [...DEFAULT_PLATFORM_STATUSES],
      companies: [ALL_COMPANIES],
    },
    metric: 'emails',
    companies: [],
    companyOptions: [],
    totals: null,
    computedAt: null,
    // The first month the rollups hold, and whether they reach the period.
    historyFrom: null,
    // The oldest month with a rollup, whatever the period.
    firstMonth: null,
    // Why a custom range was not taken, under the filters.
    periodProblem: '',
    historyComplete: true,
    // The company whose users are listed, or none.
    usersOf: null,
    loading: true,
    failed: false,
    refreshing: false,
    refreshFailed: false,
    // Answers of a request that is no longer the latest are dropped.
    requestCount: 0,
  }),
  computed: {
    // The polite announcement of a change of figures, for a screen reader.
    statusMessage() {
      if (this.loading) return this.$t('activity.loading');
      return this.failed ? '' : this.$t('activity.updated');
    },
    // The hint says only the active companies are shown: true for the default
    // selection alone, so it goes as soon as another status is ticked.
    onlyActiveShown() {
      return (
        this.filters.statuses.length === DEFAULT_PLATFORM_STATUSES.length &&
        DEFAULT_PLATFORM_STATUSES.every((status) =>
          this.filters.statuses.includes(status)
        )
      );
    },
    ...mapGetters(USER, { can: CAN }),
    locale() {
      return this.$i18n.locale;
    },
    // The users of a company are a super admin's alone.
    canSeeUsers() {
      return this.can(CAPABILITIES.ACTIVITY_READ_PLATFORM);
    },
    state() {
      return sectionState({
        loading: this.loading,
        error: this.failed,
        items: this.companies,
      });
    },
    periodLabel() {
      return this.period.preset === PRESETS.CURRENT
        ? this.$t('activity.periodThisMonth')
        : periodRangeText(this.period.from, this.period.to, this.locale);
    },
    lastMonthText() {
      return formatMonth(this.period.to, this.locale);
    },
    // `Since the start` begins at the oldest month with a rollup: this view
    // reads rollups, not the emails, so it says where its figures begin
    // rather than claim to know that nothing is older.
    periodNote() {
      return this.period.preset === PRESETS.ALL && this.firstMonth
        ? this.$t('activity.periodFromRollups', {
            month: formatMonth(this.firstMonth, this.locale),
          })
        : '';
    },
    // `All` first, like the company filter: it replaces checking each status.
    statusItems() {
      return [
        { value: ALL_STATUSES, text: this.$t('activity.allStatuses') },
        ...PLATFORM_STATUS_OPTIONS.map((value) => ({
          value,
          text: this.statusText(value),
        })),
      ];
    },
    // What the select shows as checked: `All` alone when every status is.
    statusSelection() {
      return statusSelectionOf(this.filters.statuses);
    },
    // `All` first: checked by default, it replaces checking every company.
    companyItems() {
      return [
        { value: ALL_COMPANIES, text: this.$t('activity.allCompanies') },
        ...this.companyOptions.map(({ id, name }) => ({
          value: id,
          text: name,
        })),
      ];
    },
    metricItems() {
      return COMPARISON_METRICS.map((value) => ({
        value,
        text: this.$t(`activity.${this.metricLabelKey(value)}`),
      }));
    },
    kpiMonths() {
      return totalsAsMonths(this.totals);
    },
    // The ranked companies drawn in the chart.
    ranked() {
      return comparisonRows(this.companies, this.metric);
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
      return this.usersOf
        ? this.ranked.findIndex(({ id }) => id === this.usersOf.id)
        : -1;
    },
    chartState() {
      return sectionState({
        loading: this.loading,
        error: this.failed,
        items: this.ranked,
      });
    },
    // Figures were computed at least once.
    hasFigures() {
      return !!this.computedAt;
    },
    computedAtText() {
      return this.$t('activity.computedAt', {
        date: formatDateTime(this.computedAt, this.locale),
      });
    },
    // Older months that were never computed: said under the date, never
    // silently shown as zeros.
    historyText() {
      if (!this.hasFigures || this.historyComplete || !this.historyFrom) {
        return '';
      }
      return this.$t('activity.historyIncomplete', {
        month: formatMonth(this.historyFrom, this.locale),
      });
    },
    headers() {
      return [
        { text: this.$t('activity.companyName'), value: 'name' },
        { text: this.$t('activity.companyStatus'), value: 'status' },
        {
          text: this.$t('activity.emailsCreated'),
          value: 'emails',
          align: 'right',
        },
        {
          text: this.$t('activity.customBlocksCreated'),
          value: 'customBlocks',
          align: 'right',
        },
        {
          text: this.$t('activity.activeUsers'),
          value: 'activeUsers',
          align: 'right',
        },
        {
          text: this.$t('activity.templatesAvailable'),
          value: 'templates',
          align: 'right',
        },
        { text: '', value: 'actions', align: 'right', sortable: false },
      ];
    },
    // The filters of the companies table: what it is read with, and what the
    // CSV download of it carries (the same rows).
    exportParams() {
      const params = {
        from: this.period.from,
        to: this.period.to,
        status: this.filters.statuses.join(','),
      };
      const companyIds = companyIdsOf(this.filters.companies);
      if (companyIds.length) params.companyIds = companyIds.join(',');
      return params;
    },
    summaryCsv: () => activityPlatformSummaryCsv(),
    usersCsv: () => activityPlatformUsersCsv(),
    usersParams() {
      return { companyId: this.usersOf ? this.usersOf.id : '' };
    },
    usersUrl: () => activityPlatformUsers(),
    usersHeaders() {
      return [
        { text: this.$t('activity.userName'), value: 'name' },
        { text: this.$t('activity.userRole'), value: 'role' },
        { text: this.$t('activity.userLastActivity'), value: 'lastActivity' },
        { text: this.$t('activity.userStatus'), value: 'isDeactivated' },
      ].map((header) => ({ ...header, sortable: false }));
    },
  },
  watch: {
    period: 'load',
    filters: { handler: 'load', deep: true },
  },
  mounted() {
    this.load();
  },
  methods: {
    selectCompanies,
    selectStatuses,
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
    groupStatusColor,
    // The wording of the companies list.
    statusText(status) {
      const key = groupStatusLabelKey(status);
      return key ? this.$t(key) : status;
    },
    roleText(role) {
      const key = getRoleLabelKey(role);
      return key ? this.$t(key) : role;
    },
    dateOf(value) {
      return formatDateTime(value, this.locale);
    },
    companyViewRoute(company) {
      return { path: '/activity', query: { companyId: company.id } };
    },
    showUsers(company) {
      this.usersOf = company;
      this.$nextTick(() => {
        const title = document.getElementById('activity-users-title');
        if (title) {
          title.scrollIntoView({ block: 'start' });
          title.focus({ preventScroll: true });
        }
      });
    },
    // A click on a bar of the chart picks the company of that bar.
    pick(index) {
      const company = this.ranked[index];
      if (company) this.showUsers(company);
    },
    // `Since the start` follows the oldest month with a rollup, which a
    // refresh or a backfill can change.
    followFirstMonth() {
      if (this.period.preset !== PRESETS.ALL) return;
      const next = periodOfPreset(PRESETS.ALL, undefined, this.firstMonth);
      if (next.from !== this.period.from) this.$emit('period', next);
    },
    async load() {
      const request = ++this.requestCount;
      this.loading = true;
      this.failed = false;
      try {
        const params = this.exportParams;
        const summary = await this.$axios.$get(activityPlatformSummary(), {
          params,
        });
        if (request !== this.requestCount) return;
        // An answer that is not a summary is a failure, not an empty period.
        if (!summary || !Array.isArray(summary.companies)) {
          throw new Error('Unexpected summary');
        }
        this.companies = summary.companies;
        this.companyOptions = summary.companyOptions || [];
        this.totals = summary.totals || null;
        this.computedAt = summary.computedAt || null;
        this.historyFrom = summary.historyFrom || null;
        this.firstMonth = summary.firstMonth || null;
        this.followFirstMonth();
        this.historyComplete = summary.historyComplete !== false;
        // A status that no longer lists a company drops it from the filter and
        // from the users list.
        const known = new Set(this.companyOptions.map(({ id }) => id));
        const asked = companyIdsOf(this.filters.companies);
        const kept = asked.filter((id) => known.has(id));
        if (kept.length !== asked.length) {
          this.filters.companies = selectCompanies(kept);
        }
        if (this.usersOf && !known.has(this.usersOf.id)) this.usersOf = null;
      } catch (error) {
        if (request !== this.requestCount) return;
        this.failed = true;
      } finally {
        if (request === this.requestCount) this.loading = false;
      }
    },
    // Recomputes the rollups now (a super admin's), then reads them again.
    async refresh() {
      if (this.refreshing) return;
      this.refreshing = true;
      this.refreshFailed = false;
      try {
        await this.$axios.$post(activityPlatformRollupsRefresh());
        await this.load();
      } catch (error) {
        this.refreshFailed = true;
      } finally {
        this.refreshing = false;
      }
    },
  },
};
</script>

<template>
  <div class="activity-platform">
    <p class="activity-platform__intro">
      {{ $t('activity.platformSubtitle') }}
    </p>

    <!-- The look of the filters of the email listing: a bordered panel, the
         labels above the fields. -->
    <section class="activity-filters" :aria-label="$t('activity.filters')">
      <div class="activity-filters__row">
        <activity-period-picker
          :value="period"
          :first-month="firstMonth"
          @input="$emit('period', $event)"
          @problem="periodProblem = $event"
        />
        <bs-select
          :value="filters.companies"
          class="activity-filters__field"
          :items="companyItems"
          :label="$t('activity.filterCompanies')"
          item-value="value"
          item-text="text"
          multiple
          small-chips
          dense
          @input="filters.companies = selectCompanies($event)"
        />
        <bs-select
          :value="statusSelection"
          class="activity-filters__field"
          :items="statusItems"
          :label="$t('activity.filterStatus')"
          item-value="value"
          item-text="text"
          multiple
          small-chips
          dense
          @input="filters.statuses = selectStatuses($event)"
        />
      </div>
      <!-- What would make a field taller sits under the row, not in it. -->
      <p v-if="periodProblem" class="activity-filters__note" role="alert">
        <v-icon x-small class="mr-1" v-text="'mdi-alert-circle-outline'" />
        {{ periodProblem }}
      </p>
      <p v-else-if="periodNote" class="activity-filters__note">
        <v-icon x-small class="mr-1" v-text="'mdi-information-outline'" />
        {{ periodNote }}
      </p>
      <p v-if="onlyActiveShown" class="activity-filters__note">
        <v-icon x-small class="mr-1" v-text="'mdi-information-outline'" />
        {{ $t('activity.statusFilterHint') }}
      </p>
    </section>

    <!-- Where the figures come from: this view reads figures computed every
         night, the Company view reads the database live. -->
    <p class="bs-visually-hidden" role="status" aria-live="polite">
      {{ statusMessage }}
    </p>
    <div class="activity-platform__fresh" aria-live="polite">
      <template v-if="hasFigures || loading">
        <div>
          <p class="activity-platform__computed">
            <v-icon small class="mr-1" v-text="'mdi-clock-outline'" />
            <span v-if="hasFigures">{{ computedAtText }}</span>
          </p>
          <p class="activity-platform__hint">
            {{ $t('activity.computedHint') }}
          </p>
          <p v-if="historyText" class="activity-platform__history">
            <v-icon x-small class="mr-1" v-text="'mdi-information-outline'" />
            {{ historyText }}
          </p>
        </div>
        <v-btn
          text
          small
          color="primary"
          class="activity-platform__refresh"
          :loading="refreshing"
          :disabled="refreshing"
          @click="refresh"
        >
          <v-icon small left v-text="'mdi-refresh'" />
          {{ $t('activity.refresh') }}
        </v-btn>
      </template>
      <div v-else-if="!failed" class="activity-platform__never">
        <p class="activity-platform__computed">
          <v-icon small class="mr-1" v-text="'mdi-clock-alert-outline'" />
          {{ $t('activity.neverComputed') }}
        </p>
        <p class="activity-platform__hint">
          {{ $t('activity.neverComputedHint') }}
        </p>
        <v-btn
          outlined
          color="primary"
          :loading="refreshing"
          :disabled="refreshing"
          @click="refresh"
        >
          <v-icon left v-text="'mdi-refresh'" />
          {{ $t('activity.compute') }}
        </v-btn>
      </div>
    </div>
    <v-alert v-if="refreshFailed" type="error" outlined dense role="alert">
      {{ $t('activity.refreshFailed') }}
    </v-alert>

    <activity-kpis
      :months="kpiMonths"
      :period-label="periodLabel"
      :last-month="lastMonthText"
      :active-users-help="$t('activity.activeUsersHelp')"
      :loading="loading"
      :error="failed"
      :templates-available="totals ? totals.templates : 0"
    />

    <!-- The one chart: the companies ranked on one figure. -->
    <v-card outlined class="activity-platform__chart">
      <header class="activity-platform__chart-header">
        <div>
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
      <div class="activity-platform__chart-body" :aria-busy="String(loading)">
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
          <v-btn outlined color="primary" @click="load">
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
          :labels="ranked.map((row) => row.name)"
          :datasets="datasets"
          :alternative="alternative"
          :caption="$t('activity.comparisonCaption')"
          :category-label="$t('activity.companyName')"
          :format-value="formatValue"
          :selected-index="chartSelected"
          @select="pick"
        />
      </div>
    </v-card>

    <section
      class="activity-platform__section"
      :aria-busy="String(state === 'loading')"
    >
      <header class="activity-platform__section-header">
        <div class="activity-platform__heading">
          <h2 class="activity-platform__title">
            {{ $t('activity.companiesTitle') }}
          </h2>
          <p class="activity-platform__hint">
            {{ $t('activity.companiesHint') }}
          </p>
        </div>
        <activity-export-link
          :route="summaryCsv"
          :params="exportParams"
          :list="$t('activity.companiesTitle')"
        />
      </header>
      <div
        v-if="state === 'error'"
        class="activity-platform__message"
        role="alert"
      >
        <v-icon
          color="error"
          class="mb-2"
          v-text="'mdi-alert-circle-outline'"
        />
        <p class="mb-3">{{ $t('activity.error') }}</p>
        <v-btn outlined color="primary" @click="load">
          {{ $t('activity.retry') }}
        </v-btn>
      </div>
      <bs-data-table
        v-else
        :headers="headers"
        :items="companies"
        :loading="loading"
        :items-per-page="25"
        :mobile-breakpoint="0"
        :empty-message="$t('activity.noCompanies')"
        sort-by="emails"
        :sort-desc="true"
        :aria-label="$t('activity.companiesTitle')"
        class="activity-platform__table"
      >
        <template #item.name="{ item }">
          <span class="activity-platform__name">{{ item.name }}</span>
        </template>
        <template #item.status="{ item }">
          <v-chip
            small
            :color="groupStatusColor(item.status)"
            :outlined="item.status !== 'active'"
            :dark="item.status === 'active'"
            :class="`activity-platform__chip--${item.status}`"
          >
            {{ statusText(item.status) }}
          </v-chip>
        </template>
        <template #item.emails="{ item }">{{
          formatValue(item.emails)
        }}</template>
        <template #item.customBlocks="{ item }">
          {{ formatValue(item.customBlocks) }}
        </template>
        <template #item.activeUsers="{ item }">
          {{ formatValue(item.activeUsers) }}
        </template>
        <template #item.templates="{ item }">
          {{ formatValue(item.templates) }}
        </template>
        <template #item.actions="{ item }">
          <v-btn
            text
            small
            class="activity-platform__action"
            :to="companyViewRoute(item)"
            :aria-label="
              $t('activity.openCompanyViewOf', { company: item.name })
            "
          >
            {{ $t('activity.openCompanyView') }}
          </v-btn>
          <v-btn
            v-if="canSeeUsers"
            text
            small
            class="activity-platform__action"
            :aria-label="$t('activity.showUsersOf', { company: item.name })"
            @click="showUsers(item)"
          >
            {{ $t('activity.showUsers') }}
          </v-btn>
        </template>
      </bs-data-table>
    </section>

    <activity-cursor-list
      v-if="canSeeUsers && usersOf"
      :key="usersOf.id"
      class="activity-platform__section"
      metric="activeUsers"
      :url="usersUrl"
      :params="usersParams"
      :export-route="usersCsv"
      :headers="usersHeaders"
      :empty-message="$t('activity.noUsers')"
      :title="$t('activity.usersTitle', { company: usersOf.name })"
      :hint="$t('activity.usersHint')"
      title-id="activity-users-title"
    >
      <template #actions>
        <v-btn text small @click="usersOf = null">
          {{ $t('activity.closeUsers') }}
        </v-btn>
      </template>
      <template #item.name="{ item }">
        <span class="activity-platform__name">{{ item.name }}</span>
      </template>
      <template #item.role="{ item }">
        <span class="text--secondary">{{ roleText(item.role) }}</span>
      </template>
      <template #item.lastActivity="{ item }">
        <span class="text--secondary">{{ dateOf(item.lastActivity) }}</span>
      </template>
      <template #item.isDeactivated="{ item }">
        <v-chip
          small
          label
          outlined
          :class="`activity-platform__chip--${
            item.isDeactivated ? 'warning' : 'success'
          }`"
        >
          {{
            item.isDeactivated
              ? $t('activity.userDeactivated')
              : $t('activity.userActive')
          }}
        </v-chip>
      </template>
    </activity-cursor-list>
  </div>
</template>

<style lang="scss" scoped>
// The text of an outlined chip takes the base colour of the theme, under 4.5:1
// on white: the dark "ink" tokens of the feedback colours carry the text.
.activity-platform__chip {
  &--success.v-chip.v-chip--outlined {
    color: var(--success-ink);
  }

  &--warning.v-chip.v-chip--outlined {
    color: var(--warning-ink);
  }

  // The companies list's chips (active filled, the others outlined): the
  // outlined text takes the dark ink, as the base colours are under 4.5:1
  // (`!important`: Vuetify's own `info--text` is).
  &--demo.v-chip.v-chip--outlined {
    color: var(--info-ink) !important;
  }

  &--inactive.v-chip.v-chip--outlined {
    color: var(--gray-800) !important;
  }
}

.activity-platform {
  display: flex;
  flex-direction: column;
  gap: 24px;

  &__intro,
  &__hint {
    margin: 0;
    font-size: 0.875rem;
    color: var(--gray-700);
  }

  &__fresh {
    display: flex;
    flex-wrap: wrap;
    align-items: flex-start;
    justify-content: space-between;
    gap: 8px 16px;
    margin-bottom: -8px;
  }

  &__never {
    display: flex;
    flex-direction: column;
    align-items: flex-start;
    gap: 8px;
  }

  &__history {
    display: flex;
    align-items: center;
    margin: 4px 0 0;
    font-size: 0.75rem;
    color: var(--gray-800);
  }

  &__refresh {
    text-transform: none;
    letter-spacing: normal;

    &:focus-visible {
      outline: 2px solid var(--v-accent-base);
      outline-offset: 1px;
    }
  }

  &__computed {
    display: flex;
    align-items: center;
    margin: 0;
    font-size: 0.875rem;
    font-weight: 500;
    color: var(--gray-900);
  }

  &__chart {
    border-radius: 10px;
    box-shadow: none;
  }

  &__chart-header {
    display: flex;
    flex-wrap: wrap;
    align-items: flex-start;
    justify-content: space-between;
    gap: 16px;
    padding: 20px 20px 0;
  }

  &__metric {
    min-width: 260px;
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

  // The title on the left, the export at the right end of its line, as the
  // other lists (the heading wraps its own text, the button keeps its edge).
  &__section-header {
    display: flex;
    flex-wrap: wrap;
    align-items: flex-start;
    gap: 16px;
    margin-bottom: 16px;

    > :last-child {
      margin-left: auto;
    }
  }

  &__heading {
    flex: 1 1 320px;
    min-width: 0;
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

  &__section > &__message {
    border: 1px solid var(--gray-300);
    border-radius: 8px;
  }

  &__name {
    font-weight: 500;
    color: var(--gray-900);
  }

  // The figures line up under their header, digit under digit. A long header
  // wraps onto two lines: on one line the table is wider than the page up to
  // 1440px, and the last column is cut.
  &__table {
    ::v-deep .v-data-table-header th {
      white-space: normal;
    }

    ::v-deep th.text-right,
    ::v-deep td.text-right {
      text-align: right;
      font-variant-numeric: tabular-nums;
    }
  }

  &__action {
    text-transform: none;
    letter-spacing: normal;

    &:focus-visible {
      // As the row actions menu (bs-row-actions.vue).
      outline: 2px solid var(--v-accent-base);
      outline-offset: 1px;
    }
  }
}

// The panel of the email listing's filters (mailings-filters.vue): the fields
// on one line on a desktop, the notes under them.
.activity-filters {
  padding: 16px 16px 4px;
  background: var(--surface-muted);
  border: 1px solid var(--gray-300);
  border-radius: 10px;

  &__row {
    display: flex;
    flex-wrap: wrap;
    align-items: flex-start;
    gap: 0 16px;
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
    margin: 0 0 12px;
    font-size: 0.75rem;
    color: var(--gray-800);
  }
}
</style>
