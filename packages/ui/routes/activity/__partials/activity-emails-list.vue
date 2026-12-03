<script>
import ActivityEmailLink from '~/components/activity/activity-email-link.vue';
import ActivityCursorList from './activity-cursor-list.vue';
import {
  activityCompanyEmails,
  activityCompanyEmailsCsv,
} from '~/helpers/api-routes.js';
import {
  formatDateTime,
  formatMonth,
  locationLabel,
} from '~/helpers/activity.js';

// The emails created in one month: the shared cursor list with the columns of
// an email.
export default {
  name: 'ActivityEmailsList',
  components: { ActivityCursorList, ActivityEmailLink },
  props: {
    month: { type: String, required: true },
    // A super admin names the company; anyone else is scoped by the server.
    companyId: { type: String, default: '' },
    templateId: { type: String, default: '' },
  },
  computed: {
    locale() {
      return this.$i18n.locale;
    },
    exportRoute: () => activityCompanyEmailsCsv(),
    url: () => activityCompanyEmails(),
    params() {
      const params = { month: this.month };
      if (this.companyId) params.companyId = this.companyId;
      if (this.templateId) params.templateId = this.templateId;
      return params;
    },
    // The id the toggle of the month points to.
    regionId() {
      return `activity-month-region-${this.month}`;
    },
    monthLabel() {
      return formatMonth(this.month, this.locale);
    },
    headers() {
      return [
        { text: this.$t('activity.emailName'), value: 'name' },
        { text: this.$t('activity.emailAuthor'), value: 'author' },
        { text: this.$t('activity.emailTemplate'), value: 'template' },
        { text: this.$t('activity.emailLocation'), value: 'location' },
        { text: this.$t('activity.emailCreatedAt'), value: 'createdAt' },
      ].map((header) => ({ ...header, sortable: false }));
    },
  },
  methods: {
    placeOf(item) {
      return locationLabel(item.location);
    },
    dateOf(item) {
      return formatDateTime(item.createdAt, this.locale);
    },
  },
};
</script>

<template>
  <activity-cursor-list
    metric="emails"
    :url="url"
    :params="params"
    :export-route="exportRoute"
    :headers="headers"
    :empty-message="$t('activity.noEmails')"
    :title="$t('activity.emailsTitle', { month: monthLabel })"
    :region-id="regionId"
    nested
  >
    <template #item.name="{ item }">
      <activity-email-link :id="item.id" :name="item.name" />
    </template>
    <template #item.author="{ item }">
      <span class="text--secondary">{{ item.author || '–' }}</span>
    </template>
    <template #item.template="{ item }">
      <span class="text--secondary">{{ item.template || '–' }}</span>
    </template>
    <template #item.location="{ item }">
      <span class="text--secondary">{{ placeOf(item) }}</span>
    </template>
    <template #item.createdAt="{ item }">
      <span class="text--secondary">{{ dateOf(item) }}</span>
    </template>
  </activity-cursor-list>
</template>
