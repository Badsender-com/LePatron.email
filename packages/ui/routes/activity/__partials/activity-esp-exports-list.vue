<script>
import ActivityCursorList from './activity-cursor-list.vue';
import { activityCompanyEspExports } from '~/helpers/api-routes.js';
import { espTypeLabel, formatMonth } from '~/helpers/activity.js';

// The emails of the company exported to an ESP: the shared cursor list with
// the columns of an export. There is no date of export: the stored reference
// holds none, so the month shown is the one the email was created in.
export default {
  name: 'ActivityEspExportsList',
  components: { ActivityCursorList },
  props: {
    // A super admin names the company; anyone else is scoped by the server.
    companyId: { type: String, default: '' },
  },
  computed: {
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
      <span class="activity-name">{{ item.email }}</span>
    </template>
    <template #item.createdMonth="{ item }">
      <span class="text--secondary">{{ monthOf(item) }}</span>
    </template>
  </activity-cursor-list>
</template>

<style lang="scss" scoped>
.activity-name {
  font-weight: 500;
  color: var(--gray-900);
}
</style>
