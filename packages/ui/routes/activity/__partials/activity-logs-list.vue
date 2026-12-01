<script>
import { mapGetters } from 'vuex';
import ActivityCursorList from './activity-cursor-list.vue';
import {
  activityCompanyLogs,
  activityCompanyLogsCsv,
} from '~/helpers/api-routes.js';
import { formatDateTime, logStatusOf } from '~/helpers/activity.js';
import { CAN, USER } from '~/store/user.js';
import { CAPABILITIES } from '../../../../shared/access/roles.js';

// The API and ESP call errors of the company: the shared cursor list with the
// columns of a log. The log only holds the calls that failed (the Adobe
// connector writes one when a call to Adobe fails). A log is shown as its
// date, its status and the start of its response, which the server has
// shortened and cleaned of secrets: the stored request and the full response
// never reach the page. The errors written without a user belong to no
// company: only a super admin is offered them, and the server refuses them to
// anyone else.
export default {
  name: 'ActivityLogsList',
  components: { ActivityCursorList },
  props: {
    // A super admin names the company; anyone else is scoped by the server.
    companyId: { type: String, default: '' },
  },
  data: () => ({ withoutUser: false }),
  computed: {
    ...mapGetters(USER, { can: CAN }),
    exportRoute: () => activityCompanyLogsCsv(),
    url: () => activityCompanyLogs(),
    canReadWithoutUser() {
      return this.can(CAPABILITIES.ACTIVITY_READ_PLATFORM);
    },
    params() {
      if (this.canReadWithoutUser && this.withoutUser) {
        return { withoutUser: 'true' };
      }
      return this.companyId ? { companyId: this.companyId } : {};
    },
    headers() {
      return [
        { text: this.$t('activity.logDate'), value: 'createdAt' },
        { text: this.$t('activity.logStatus'), value: 'status' },
        { text: this.$t('activity.logBody'), value: 'body' },
      ].map((header) => ({ ...header, sortable: false }));
    },
  },
  methods: {
    dateOf(item) {
      return formatDateTime(item.createdAt, this.$i18n.locale);
    },
    statusOf(item) {
      const { color, key } = logStatusOf(item.status);
      return { color, label: this.$t(`activity.${key}`) };
    },
  },
};
</script>

<template>
  <activity-cursor-list
    metric="apiLogs"
    :url="url"
    :params="params"
    :export-route="exportRoute"
    :headers="headers"
    :empty-message="$t('activity.noLogs')"
    :title="$t('activity.logsTitle')"
    :hint="$t('activity.logsHint')"
    title-id="activity-logs-title"
  >
    <template v-if="canReadWithoutUser" #actions>
      <v-switch
        v-model="withoutUser"
        :label="$t('activity.logsWithoutUser')"
        :hint="$t('activity.logsWithoutUserHint')"
        persistent-hint
        dense
        class="mt-0"
      />
    </template>
    <template #item.createdAt="{ item }">
      <span class="text--secondary">{{ dateOf(item) }}</span>
    </template>
    <template #item.status="{ item }">
      <v-chip small outlined :color="statusOf(item).color">
        <span class="activity-status__code">{{ item.status || '–' }}</span>
        <span class="activity-status__label">{{ statusOf(item).label }}</span>
      </v-chip>
    </template>
    <template #item.body="{ item }">
      <span class="activity-log-body text--secondary">
        {{ item.body || '–' }}
      </span>
    </template>
  </activity-cursor-list>
</template>

<style lang="scss" scoped>
.activity-status {
  &__code {
    font-weight: 600;
  }

  &__label {
    margin-left: 6px;
  }
}

// The start of a response is technical text: monospace, wrapped, bounded.
.activity-log-body {
  display: block;
  max-width: 560px;
  padding: 8px 0;
  font-family: ui-monospace, SFMono-Regular, Menlo, Consolas, monospace;
  font-size: 0.8125rem;
  line-height: 1.4;
  overflow-wrap: anywhere;
}
</style>
