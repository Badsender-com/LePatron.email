<script>
import BsDataTable from '~/components/data-table/bs-data-table.vue';
import { activityCompanyEmails } from '~/helpers/api-routes.js';
import {
  formatDateTime,
  formatMonth,
  locationLabel,
  sectionState,
} from '~/helpers/activity.js';

const PAGE_SIZE = 25;

// The emails created in one month, 25 at a time. The server pages by cursor
// (keyset): it hands over the cursor of the next page, never a total or a
// page number, so the list goes forward and back through the cursors it has
// seen, and never loads everything.
export default {
  name: 'ActivityEmailsList',
  components: { BsDataTable },
  props: {
    month: { type: String, required: true },
    // A super admin names the company; anyone else is scoped by the server.
    companyId: { type: String, default: '' },
    templateId: { type: String, default: '' },
  },
  data: () => ({
    items: [],
    // The cursor that opens each page seen so far: the first has none.
    cursors: [undefined],
    nextCursor: null,
    loading: true,
    failed: false,
    // Answers of a request that is no longer the latest are dropped.
    requestCount: 0,
  }),
  computed: {
    locale() {
      return this.$i18n.locale;
    },
    pageNumber() {
      return this.cursors.length;
    },
    state() {
      return sectionState({
        loading: this.loading,
        error: this.failed,
        items: this.items,
      });
    },
    showPager() {
      return !this.loading && (this.pageNumber > 1 || !!this.nextCursor);
    },
    monthLabel() {
      return formatMonth(this.month, this.locale);
    },
    headers() {
      return [
        {
          text: this.$t('activity.emailName'),
          value: 'name',
          sortable: false,
        },
        {
          text: this.$t('activity.emailAuthor'),
          value: 'author',
          sortable: false,
        },
        {
          text: this.$t('activity.emailTemplate'),
          value: 'template',
          sortable: false,
        },
        {
          text: this.$t('activity.emailLocation'),
          value: 'location',
          sortable: false,
        },
        {
          text: this.$t('activity.emailCreatedAt'),
          value: 'createdAt',
          sortable: false,
        },
      ];
    },
  },
  watch: {
    month: 'reset',
    companyId: 'reset',
    templateId: 'reset',
  },
  mounted() {
    this.load();
  },
  methods: {
    placeOf(item) {
      return locationLabel(item.location);
    },
    dateOf(item) {
      return formatDateTime(item.createdAt, this.locale);
    },
    reset() {
      this.cursors = [undefined];
      this.load();
    },
    async load() {
      const request = ++this.requestCount;
      this.loading = true;
      this.failed = false;
      try {
        const params = { month: this.month, limit: PAGE_SIZE };
        const cursor = this.cursors[this.cursors.length - 1];
        if (cursor) params.cursor = cursor;
        if (this.companyId) params.companyId = this.companyId;
        if (this.templateId) params.templateId = this.templateId;
        const page = await this.$axios.$get(activityCompanyEmails(), {
          params,
        });
        if (request !== this.requestCount) return;
        // An answer that is not a page is a failure, not an empty month.
        if (!page || !Array.isArray(page.items)) {
          throw new Error('Unexpected page');
        }
        this.items = page.items.map((item) => ({
          ...item,
          location: item.location || {},
        }));
        this.nextCursor = page.nextCursor || null;
      } catch (error) {
        if (request !== this.requestCount) return;
        this.failed = true;
        this.items = [];
        this.nextCursor = null;
      } finally {
        if (request === this.requestCount) this.loading = false;
      }
    },
    next() {
      if (!this.nextCursor || this.loading) return;
      this.cursors = [...this.cursors, this.nextCursor];
      this.load();
    },
    previous() {
      if (this.pageNumber < 2 || this.loading) return;
      this.cursors = this.cursors.slice(0, -1);
      this.load();
    },
  },
};
</script>

<template>
  <section
    class="activity-emails"
    aria-labelledby="activity-emails-title"
    :aria-busy="String(state === 'loading')"
  >
    <header class="activity-emails__header">
      <div>
        <h2 id="activity-emails-title" class="activity-emails__title">
          {{ $t('activity.emailsTitle', { month: monthLabel }) }}
        </h2>
        <p class="activity-emails__hint">{{ $t('activity.emailsHint') }}</p>
      </div>
      <v-btn outlined color="primary" @click="$emit('close')">
        {{ $t('activity.emailsClose') }}
      </v-btn>
    </header>

    <div v-if="state === 'error'" class="activity-emails__message" role="alert">
      <v-icon color="error" class="mb-2" v-text="'mdi-alert-circle-outline'" />
      <p class="mb-3">{{ $t('activity.error') }}</p>
      <v-btn outlined color="primary" @click="load">
        {{ $t('activity.retry') }}
      </v-btn>
    </div>
    <template v-else>
      <bs-data-table
        :headers="headers"
        :items="items"
        :loading="loading"
        :items-per-page="25"
        :mobile-breakpoint="0"
        :pagination-threshold="1000"
        :empty-message="$t('activity.noEmails')"
        class="activity-emails__table"
      >
        <template #item.name="{ item }">
          <span class="activity-emails__name">{{ item.name }}</span>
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
      </bs-data-table>

      <!-- The footer of the listings, for a list the server pages by cursor:
           no total and no page jump, only the neighbours. -->
      <nav
        v-if="showPager"
        class="activity-emails__pager"
        :aria-label="$t('activity.emailsTitle', { month: monthLabel })"
      >
        <span class="activity-emails__page" aria-live="polite">
          {{ $t('activity.pageNumber', { page: pageNumber }) }}
        </span>
        <v-btn
          icon
          :disabled="pageNumber < 2"
          :aria-label="$t('activity.previousPage')"
          @click="previous"
        >
          <v-icon v-text="'mdi-chevron-left'" />
        </v-btn>
        <v-btn
          icon
          :disabled="!nextCursor"
          :aria-label="$t('activity.nextPage')"
          @click="next"
        >
          <v-icon v-text="'mdi-chevron-right'" />
        </v-btn>
      </nav>
    </template>
  </section>
</template>

<style lang="scss" scoped>
.activity-emails {
  &__header {
    display: flex;
    flex-wrap: wrap;
    align-items: flex-start;
    justify-content: space-between;
    gap: 16px;
    margin-bottom: 16px;
  }

  &__title {
    margin: 0;
    font-size: 1.125rem;
    font-weight: 600;
    line-height: 1.4;
    color: var(--gray-900);
  }

  &__hint {
    margin: 4px 0 0;
    font-size: 0.875rem;
    color: var(--gray-700);
  }

  &__name {
    font-weight: 500;
    color: var(--gray-900);
  }

  &__pager {
    display: flex;
    align-items: center;
    justify-content: flex-end;
    gap: 4px;
    padding: 8px 4px 0;
    font-size: 0.875rem;
    color: var(--gray-700);
  }

  &__page {
    margin-right: 12px;
  }

  &__message {
    display: flex;
    flex-direction: column;
    align-items: center;
    padding: 48px 16px;
    text-align: center;
    color: var(--gray-700);
    border: 1px solid var(--gray-300);
    border-radius: 8px;
  }
}
</style>
