<script>
import ActivityCursorList from './activity-cursor-list.vue';
import {
  activityCompanyCustomBlocks,
  activityCompanyCustomBlocksCsv,
} from '~/helpers/api-routes.js';
import { formatDateTime } from '~/helpers/activity.js';

// The custom blocks of the company, narrowed by the template filter of the
// page: the shared cursor list with the columns of a block.
export default {
  name: 'ActivityCustomBlocksList',
  components: { ActivityCursorList },
  props: {
    // A super admin names the company; anyone else is scoped by the server.
    companyId: { type: String, default: '' },
    templateId: { type: String, default: '' },
  },
  computed: {
    exportRoute: () => activityCompanyCustomBlocksCsv(),
    url: () => activityCompanyCustomBlocks(),
    params() {
      const params = {};
      if (this.companyId) params.companyId = this.companyId;
      if (this.templateId) params.templateId = this.templateId;
      return params;
    },
    headers() {
      return [
        { text: this.$t('activity.blockName'), value: 'name' },
        { text: this.$t('activity.blockDescription'), value: 'category' },
        { text: this.$t('activity.blockTemplate'), value: 'template' },
        { text: this.$t('activity.blockAuthor'), value: 'author' },
        { text: this.$t('activity.blockCreatedAt'), value: 'createdAt' },
      ].map((header) => ({ ...header, sortable: false }));
    },
  },
  methods: {
    dateOf(item) {
      return formatDateTime(item.createdAt, this.$i18n.locale);
    },
  },
};
</script>

<template>
  <activity-cursor-list
    metric="customBlocks"
    :url="url"
    :params="params"
    :export-route="exportRoute"
    :headers="headers"
    :empty-message="$t('activity.noBlocks')"
    :title="$t('activity.blocksTitle')"
    :hint="$t('activity.blocksHint')"
    title-id="activity-blocks-title"
  >
    <template #item.name="{ item }">
      <span class="activity-name">{{ item.name }}</span>
    </template>
    <template #item.category="{ item }">
      <span class="text--secondary">{{ item.category || '–' }}</span>
    </template>
    <template #item.template="{ item }">
      <span class="text--secondary">{{ item.template || '–' }}</span>
    </template>
    <template #item.author="{ item }">
      <span class="text--secondary">{{ item.author || '–' }}</span>
    </template>
    <template #item.createdAt="{ item }">
      <span class="text--secondary">{{ dateOf(item) }}</span>
    </template>
  </activity-cursor-list>
</template>

<style lang="scss" scoped>
.activity-name {
  font-weight: 500;
  color: var(--gray-900);
}
</style>
