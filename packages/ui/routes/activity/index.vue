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
} from '~/helpers/activity.js';
import BsPageHeader from '~/components/layout/bs-page-header.vue';
import ActivityKpis from './__partials/activity-kpis.vue';
import ActivityMonthlyChart from './__partials/activity-monthly-chart.vue';

// The Activity page (epic #1642, ADR 0030). For now the Company view only:
// the figures of one company, read live. A company admin and a tech admin
// read their own; a super admin, until the Platform view ships, reads the
// company they selected.
export default {
  name: 'PageActivity',
  components: { BsPageHeader, ActivityKpis, ActivityMonthlyChart },
  mixins: [mixinPageTitle],
  layout: 'default',
  meta: { acl: acls.ACL_ACTIVITY_READ },
  data: () => ({
    period: DEFAULT_PERIOD,
    periodOptions: PERIOD_OPTIONS,
    months: [],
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
    periodItems() {
      return this.periodOptions.map((count) => ({
        value: count,
        text: this.$t('activity.periodMonths', { count }),
      }));
    },
  },
  watch: {
    period: 'load',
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
        const summary = await this.$axios.$get(activityCompanySummary(), {
          params,
        });
        if (request !== this.requestCount) return;
        // An answer that is not a summary is a failure, not an empty period.
        if (!summary || !Array.isArray(summary.months)) {
          throw new Error('Unexpected summary');
        }
        this.months = summary.months;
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
      <p class="text-body-2 text--secondary">{{ $t('activity.subtitle') }}</p>
      <v-alert v-if="needsCompany" type="info" outlined>
        {{ $t('activity.noCompany') }}
      </v-alert>
      <template v-else>
        <v-card outlined class="mb-4">
          <v-card-text class="d-flex align-center flex-wrap">
            <v-select
              v-model="period"
              :items="periodItems"
              :label="$t('activity.period')"
              item-value="value"
              item-text="text"
              dense
              outlined
              hide-details
              class="activity-period"
            />
          </v-card-text>
        </v-card>
        <activity-kpis
          :months="months"
          :period="period"
          :loading="loading"
          :error="failed"
        />
        <activity-monthly-chart
          :months="months"
          :loading="loading"
          :error="failed"
          @retry="load"
        />
      </template>
    </v-container>
  </div>
</template>

<style scoped>
.activity-period {
  max-width: 220px;
}
</style>
