<script>
import ActivityStatusText from '~/components/activity/activity-status-text.vue';
import BsSelect from '~/components/form/bs-select.vue';
import { getRoleLabelKey } from '~/helpers/constants/roles.js';
import {
  activityPlatformUsers,
  activityPlatformUsersCsv,
} from '~/helpers/api-routes.js';
import { formatDateTime } from '~/helpers/activity.js';
import ActivityCursorList from './activity-cursor-list.vue';

// The users of one company, in the Platform view (ADR 0030): a super admin's
// list, always on the page under the companies table, with its own company
// select. The view owns the company picked (a bar of the comparison picks it
// too); this section shows its select and its list, and sends a new pick back
// (`change`). Before a company is picked, it says to pick one.
export default {
  name: 'ActivityPlatformUsers',
  components: { ActivityCursorList, ActivityStatusText, BsSelect },
  props: {
    // The companies of the filters of the view: { id, name }.
    companies: { type: Array, default: () => [] },
    // The company whose users are listed, '' for none.
    companyId: { type: String, default: '' },
  },
  computed: {
    locale() {
      return this.$i18n.locale;
    },
    // By name, as one looks a company up.
    companyItems() {
      return this.companies
        .map(({ id, name }) => ({ value: id, text: name }))
        .sort((a, b) => a.text.localeCompare(b.text, this.locale));
    },
    params() {
      return { companyId: this.companyId };
    },
    url: () => activityPlatformUsers(),
    exportRoute() {
      return this.companyId ? activityPlatformUsersCsv() : '';
    },
    idleMessage() {
      return this.companyId ? '' : this.$t('activity.usersPickCompany');
    },
    headers() {
      return [
        { text: this.$t('activity.userName'), value: 'name' },
        { text: this.$t('activity.userRole'), value: 'role' },
        { text: this.$t('activity.userLastActivity'), value: 'lastActivity' },
        { text: this.$t('activity.userStatus'), value: 'isDeactivated' },
      ].map((header) => ({ ...header, sortable: false }));
    },
  },
  methods: {
    roleText(role) {
      const key = getRoleLabelKey(role);
      return key ? this.$t(key) : role;
    },
    dateOf(value) {
      return formatDateTime(value, this.locale);
    },
  },
};
</script>

<template>
  <activity-cursor-list
    class="activity-users"
    :url="url"
    :params="params"
    :export-route="exportRoute"
    :headers="headers"
    :empty-message="$t('activity.noUsers')"
    :idle-message="idleMessage"
    :title="$t('activity.usersTitle')"
    :hint="$t('activity.usersHint')"
    title-id="activity-users-title"
  >
    <template #actions>
      <bs-select
        :value="companyId || null"
        class="activity-users__company"
        :items="companyItems"
        :placeholder="$t('activity.usersCompanyPlaceholder')"
        :aria-label="$t('activity.usersCompany')"
        item-value="value"
        item-text="text"
        dense
        @input="$emit('change', $event || '')"
      />
    </template>
    <template #item.name="{ item }">
      <span class="activity-users__name">{{ item.name }}</span>
    </template>
    <template #item.role="{ item }">
      <span class="text--secondary">{{ roleText(item.role) }}</span>
    </template>
    <template #item.lastActivity="{ item }">
      <span class="text--secondary">{{ dateOf(item.lastActivity) }}</span>
    </template>
    <template #item.isDeactivated="{ item }">
      <activity-status-text
        :tone="item.isDeactivated ? 'warning' : 'success'"
        :text="
          item.isDeactivated
            ? $t('activity.userDeactivated')
            : $t('activity.userActive')
        "
      />
    </template>
  </activity-cursor-list>
</template>

<style lang="scss" scoped>
.activity-users {
  &__name {
    font-weight: 500;
    color: var(--gray-900);
  }

  // On the line of the title, before the export: no room kept under it for a
  // hint (more specific than the select's own margin), as wide as a company
  // name needs.
  // The select starts level with the hint, under the title, as the select of
  // the comparison does with its label.
  @media (min-width: 600px) {
    ::v-deep .activity-list__actions {
      margin-top: calc(1.125rem * 1.4);
    }
  }

  & &__company {
    width: 280px;
    max-width: 100%;
    margin-bottom: 0;
  }
}
</style>
