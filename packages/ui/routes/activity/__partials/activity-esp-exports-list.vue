<script>
import ActivityEmailLink from '~/components/activity/activity-email-link.vue';
import ActivityCursorList from './activity-cursor-list.vue';
import {
  activityCompanyEspExports,
  activityCompanyEspExportsCsv,
} from '~/helpers/api-routes.js';
import { espTypeLabel, formatMonth } from '~/helpers/activity.js';

// The emails of the company exported to an ESP: the shared cursor list with
// the columns of an export. There is no date of export: the stored reference
// holds none, so the month shown is the one the email was created in.
export default {
  name: 'ActivityEspExportsList',
  components: { ActivityCursorList, ActivityEmailLink },
  props: {
    // A super admin names the company; anyone else is scoped by the server.
    companyId: { type: String, default: '' },
  },
  computed: {
    exportRoute: () => activityCompanyEspExportsCsv(),
    url: () => activityCompanyEspExports(),
    params() {
      return this.companyId ? { companyId: this.companyId } : {};
    },
    headers() {
      return [
        { text: this.$t('activity.espType'), value: 'espType' },
        { text: this.$t('activity.espProfile'), value: 'profile' },
        { text: this.$t('activity.espCampaign'), value: 'campaign' },
        { text: this.$t('activity.espEmail'), value: 'email' },
        { text: this.$t('activity.espCreatedMonth'), value: 'createdMonth' },
      ].map((header) => ({ ...header, sortable: false }));
    },
  },
  methods: {
    typeOf: espTypeLabel,
    monthOf(item) {
      return formatMonth(item.createdMonth, this.$i18n.locale);
    },
  },
};
</script>

<template>
  <activity-cursor-list
    metric="espExports"
    :url="url"
    :params="params"
    :export-route="exportRoute"
    :headers="headers"
    :empty-message="$t('activity.noExports')"
    :title="$t('activity.exportsTitle')"
    :hint="$t('activity.exportsHint')"
    title-id="activity-exports-title"
  >
    <template #item.espType="{ item }">
      <span class="text--secondary">{{ typeOf(item.espType) }}</span>
    </template>
    <template #item.profile="{ item }">
      <span class="text--secondary">{{ item.profile || '–' }}</span>
    </template>
    <template #item.campaign="{ item }">
      <span class="text--secondary">{{ item.campaign || '–' }}</span>
    </template>
    <template #item.email="{ item }">
      <activity-email-link :id="item.mailingId" :name="item.email" />
    </template>
    <template #item.createdMonth="{ item }">
      <span class="text--secondary">{{ monthOf(item) }}</span>
    </template>
  </activity-cursor-list>
</template>
