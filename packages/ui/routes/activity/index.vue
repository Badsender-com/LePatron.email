<script>
import { mapGetters } from 'vuex';
import mixinPageTitle from '~/helpers/mixins/mixin-page-title.js';
import * as acls from '~/helpers/pages-acls.js';
import { activityCompanySummary } from '~/helpers/api-routes.js';
import { CAN, SELECTED_GROUP, USER } from '~/store/user.js';
import {
  DEFAULT_PERIOD,
  PERIOD_OPTIONS,
  activityViewOf,
  historyNote,
} from '~/helpers/activity.js';
import BsPageHeader from '~/components/layout/bs-page-header.vue';
import BsSelect from '~/components/form/bs-select.vue';
import ActivityKpis from './__partials/activity-kpis.vue';
import ActivityMonthlyChart from './__partials/activity-monthly-chart.vue';

// The Activity page (epic #1642, ADR 0030). For now the Company view only:
// the figures of one company, read live. A company admin and a tech admin
// read their own; a super admin, until the Platform view ships, reads the
// company they selected.
export default {
  name: 'PageActivity',
  components: { BsPageHeader, BsSelect, ActivityKpis, ActivityMonthlyChart },
  mixins: [mixinPageTitle],
  layout: 'default',
  meta: { acl: acls.ACL_ACTIVITY_READ },
  data: () => ({
    period: DEFAULT_PERIOD,
    periodOptions: PERIOD_OPTIONS,
    months: [],
    // The sign-in history starts on this day (a date string), or never.
    historyStartsOn: null,
    templateOptions: [],
    // The template the custom blocks are narrowed to, '' for all.
    templateId: '',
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
          color: 'accent',
        },
        {
          key: 'templates',
          label: this.$t('activity.templatesCreated'),
          color: 'secondary',
        },
      ];
    },
    customBlocksSeries() {
      return [
        {
          key: 'customBlocks',
          label: this.$t('activity.customBlocksCreated'),
          color: 'info',
        },
      ];
    },
    activeUsersSeries() {
      return [
        {
          key: 'activeUsers',
          label: this.$t('activity.activeUsers'),
          color: 'primary',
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
    companyId: 'load',
  },
  mounted() {
    this.load();
  },
  methods: {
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
        this.templateOptions = summary.templateOptions || [];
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
        />
        <div class="activity-charts">
          <activity-monthly-chart
            :months="months"
            :series="activeUsersSeries"
            :title="$t('activity.activeUsersChartTitle')"
            :hint="$t('activity.activeUsersChartHint')"
            :caption="$t('activity.activeUsersTableCaption')"
            :note="activeUsersNote"
            type="line"
            :loading="loading"
            :error="failed"
            @retry="load"
          />
          <activity-monthly-chart
            :months="months"
            :series="emailsSeries"
            :title="$t('activity.chartTitle')"
            :hint="$t('activity.chartHint')"
            :caption="$t('activity.tableCaption')"
            :loading="loading"
            :error="failed"
            @retry="load"
          />
          <activity-monthly-chart
            :months="months"
            :series="customBlocksSeries"
            :title="$t('activity.customBlocksChartTitle')"
            :hint="$t('activity.customBlocksChartHint')"
            :caption="$t('activity.customBlocksTableCaption')"
            :loading="loading"
            :error="failed"
            @retry="load"
          />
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

@media (max-width: 960px) {
  .activity-filters {
    grid-template-columns: 1fr;
  }
}
</style>
