<script>
import ActivityEmailLink from '~/components/activity/activity-email-link.vue';
import ActivityCursorList from './activity-cursor-list.vue';
import {
  activityCompanyEspExports,
  activityCompanyEspExportsCsv,
} from '~/helpers/api-routes.js';
import { espTypeLabel, formatDateTime } from '~/helpers/activity.js';

// The emails of the company exported to an ESP: the shared cursor list with
// the columns of an export. Two dates: the creation of the email, and the date
// of the export, which is stored only for the exports made since it was added
// (a dash for the older ones).

// A campaign longer than this is shortened on screen and read whole in a
// tooltip (the text stays whole in the page, for screen readers).
const LONG_CAMPAIGN = 24;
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
        { text: this.$t('activity.espCreatedAt'), value: 'createdAt' },
        { text: this.$t('activity.espExportedAt'), value: 'exportedAt' },
        { text: this.$t('activity.espAuthor'), value: 'author' },
        { text: this.$t('activity.espConnector'), value: 'connector' },
        { text: this.$t('activity.espEmail'), value: 'email' },
        { text: this.$t('activity.espTemplate'), value: 'template' },
        { text: this.$t('activity.espCampaign'), value: 'campaign' },
      ].map((header) => ({ ...header, sortable: false }));
    },
  },
  methods: {
    // The connector, always in words: a type the app cannot name is Unknown.
    typeOf(type) {
      return type ? espTypeLabel(type) : this.$t('activity.espUnknown');
    },
    dateOf(item) {
      return formatDateTime(item.createdAt, this.$i18n.locale);
    },
    exportDateOf(item) {
      return item.exportedAt
        ? formatDateTime(item.exportedAt, this.$i18n.locale)
        : '';
    },
    isLong(campaign) {
      return !!campaign && campaign.length > LONG_CAMPAIGN;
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
    <template #item.createdAt="{ item }">
      <span class="text--secondary">{{ dateOf(item) }}</span>
    </template>
    <template #item.exportedAt="{ item }">
      <span class="text--secondary">{{ exportDateOf(item) || '–' }}</span>
    </template>
    <template #item.author="{ item }">
      <span class="text--secondary">{{ item.author || '–' }}</span>
    </template>
    <template #item.connector="{ item }">
      <!-- The badge is the neutral one of the design system and the name is
           written: the colour never carries the meaning. The profile is under
           it, to tell two profiles of the same ESP apart. -->
      <v-chip small outlined class="activity-connector">
        {{ typeOf(item.espType) }}
      </v-chip>
      <span v-if="item.profile" class="activity-profile text--secondary">
        {{ item.profile }}
      </span>
    </template>
    <template #item.email="{ item }">
      <activity-email-link :id="item.mailingId" :name="item.email" />
    </template>
    <template #item.template="{ item }">
      <span class="text--secondary">{{ item.template || '–' }}</span>
    </template>
    <template #item.campaign="{ item }">
      <span v-if="!item.campaign" class="text--secondary">{{ '–' }}</span>
      <v-tooltip v-else bottom open-on-focus :disabled="!isLong(item.campaign)">
        <template #activator="{ on, attrs }">
          <span
            class="activity-campaign text--secondary"
            :tabindex="isLong(item.campaign) ? 0 : null"
            v-bind="attrs"
            v-on="on"
            >{{ item.campaign }}</span
          >
        </template>
        <span class="activity-campaign__full">{{ item.campaign }}</span>
      </v-tooltip>
    </template>
  </activity-cursor-list>
</template>

<style lang="scss" scoped>
.activity-connector {
  display: block;
  width: fit-content;
  margin: 8px 0 4px;
  color: var(--gray-900);
}

.activity-profile {
  display: block;
  margin-bottom: 8px;
  font-size: 0.8125rem;
}

// A technical identifier: monospace, shortened to one line.
.activity-campaign {
  display: block;
  max-width: 14rem;
  font-family: ui-monospace, SFMono-Regular, Menlo, Consolas, monospace;
  font-size: 0.8125rem;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}

.activity-campaign__full {
  font-family: ui-monospace, SFMono-Regular, Menlo, Consolas, monospace;
  overflow-wrap: anywhere;
}
</style>
