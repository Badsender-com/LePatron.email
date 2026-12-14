<script>
import BsDataTable from '~/components/data-table/bs-data-table.vue';
import ActivityMetricIcon from '~/components/activity/activity-metric-icon.vue';
import ActivityExportLink from '~/components/activity/activity-export-link.vue';
import { sectionState } from '~/helpers/activity.js';

const PAGE_SIZE = 25;

// A list of the Activity page that the server pages by cursor (keyset): it
// hands over the cursor of the next page, never a total or a page number, so
// the list goes forward and back through the cursors it has seen, and never
// loads everything. The emails, the custom blocks and the ESP exports are
// this list with their own columns; the cells come in `item.<column>` slots.
export default {
  name: 'ActivityCursorList',
  components: { BsDataTable, ActivityMetricIcon, ActivityExportLink },
  props: {
    // The route of the list, and what it is asked besides the cursor.
    url: { type: String, required: true },
    params: { type: Object, default: () => ({}) },
    headers: { type: Array, required: true },
    emptyMessage: { type: String, required: true },
    // The title and the hint of the section; the id lets the page bring it
    // into view and give it the focus.
    title: { type: String, required: true },
    hint: { type: String, default: '' },
    titleId: { type: String, default: '' },
    // The metric the list is about: its icon opens the title.
    metric: { type: String, default: '' },
    // Inside a row of a table: no heading of its own, the region is named by
    // the title and the row names the rest.
    nested: { type: Boolean, default: false },
    // The id of the region, for the control that opens it.
    regionId: { type: String, default: '' },
    // The route of the CSV download of this list (ticket 1653), read with the same
    // params; none, no link.
    exportRoute: { type: String, default: '' },
    // Said in place of the list while it cannot be asked yet (the users list
    // before a company is picked): nothing is requested.
    idleMessage: { type: String, default: '' },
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
    // Nested, there is no header of the section: the export sits in the header
    // row of the table, in a narrow column of its own at the right end, so no
    // band is added above it and the other columns keep their place.
    nestedExport() {
      return this.nested && !!this.exportRoute;
    },
    tableHeaders() {
      if (!this.nestedExport) return this.headers;
      return [
        ...this.headers,
        {
          text: this.$t('activity.exportCsv'),
          value: 'export',
          sortable: false,
          align: 'end',
          width: 64,
          class: 'activity-list__export-head',
        },
      ];
    },
    // The cells the section fills: the columns, not the header actions.
    cellSlots() {
      return Object.keys(this.$scopedSlots).filter((name) =>
        name.startsWith('item.')
      );
    },
  },
  watch: {
    // Other parameters, another list: start again from the first page.
    params: { handler: 'reset', deep: true },
    url: 'reset',
  },
  mounted() {
    this.load();
  },
  methods: {
    reset() {
      this.cursors = [undefined];
      return this.load();
    },
    async load() {
      const request = ++this.requestCount;
      if (this.idleMessage) {
        this.items = [];
        this.nextCursor = null;
        this.failed = false;
        this.loading = false;
        return;
      }
      this.loading = true;
      this.failed = false;
      try {
        const params = { ...this.params, limit: PAGE_SIZE };
        const cursor = this.cursors[this.cursors.length - 1];
        if (cursor) params.cursor = cursor;
        const page = await this.$axios.$get(this.url, { params });
        if (request !== this.requestCount) return;
        // An answer that is not a page is a failure, not an empty list.
        if (!page || !Array.isArray(page.items)) {
          throw new Error('Unexpected page');
        }
        this.items = page.items;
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
      return this.load();
    },
    previous() {
      if (this.pageNumber < 2 || this.loading) return;
      this.cursors = this.cursors.slice(0, -1);
      return this.load();
    },
  },
};
</script>

<template>
  <section
    :id="regionId || null"
    class="activity-list"
    :class="{
      'activity-list--nested': nested,
      'activity-list--nested-export': nestedExport,
    }"
    :aria-label="nested ? title : null"
    :aria-labelledby="nested ? null : titleId"
    :aria-busy="String(state === 'loading')"
  >
    <header v-if="!nested" class="activity-list__header">
      <div class="activity-list__heading">
        <activity-metric-icon v-if="metric" :metric="metric" :size="32" />
        <div>
          <h2
            :id="titleId"
            :tabindex="titleId ? -1 : null"
            class="activity-list__title"
          >
            {{ title }}
          </h2>
          <p v-if="hint" class="activity-list__hint">{{ hint }}</p>
        </div>
      </div>
      <div
        v-if="exportRoute || $scopedSlots.actions"
        class="activity-list__actions"
      >
        <slot name="actions" />
        <activity-export-link
          v-if="exportRoute"
          :route="exportRoute"
          :params="params"
          :list="title"
        />
      </div>
    </header>

    <div v-if="idleMessage" class="activity-list__message">
      <v-icon class="mb-2" v-text="'mdi-account-search-outline'" />
      <p class="mb-0">{{ idleMessage }}</p>
    </div>
    <div
      v-else-if="state === 'error'"
      class="activity-list__message"
      role="alert"
    >
      <v-icon color="error" class="mb-2" v-text="'mdi-alert-circle-outline'" />
      <p class="mb-3">{{ $t('activity.error') }}</p>
      <v-btn outlined color="primary" @click="load">
        {{ $t('activity.retry') }}
      </v-btn>
    </div>
    <template v-else>
      <bs-data-table
        :headers="tableHeaders"
        :items="items"
        :loading="loading"
        :items-per-page="25"
        :mobile-breakpoint="0"
        :pagination-threshold="1000"
        :empty-message="emptyMessage"
        class="activity-list__table"
      >
        <template v-if="nestedExport" #header.export>
          <activity-export-link
            :route="exportRoute"
            :params="params"
            :list="title"
          />
        </template>
        <template v-for="name in cellSlots" #[name]="slotProps">
          <slot :name="name" v-bind="slotProps" />
        </template>
      </bs-data-table>

      <!-- The footer of the listings, for a list the server pages by cursor:
           no total and no page jump, only the neighbours. -->
      <nav v-if="showPager" class="activity-list__pager" :aria-label="title">
        <span class="activity-list__page" aria-live="polite">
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
.activity-list {
  // Inside a month row: the rows of the table go on under the month, with no
  // frame of their own. The header, rows and dividers are the table's; the
  // columns keep its horizontal padding, the first one is indented.
  &--nested {
    padding: 0;

    ::v-deep .bs-data-table-wrapper .bs-data-table {
      border: 0;
      border-radius: 0;
      box-shadow: none;
      background: transparent;
    }

    ::v-deep .bs-data-table-wrapper .bs-data-table tr > :first-child {
      padding-left: 40px !important;
    }

    // A phone has no width to spare: a smaller indent.
    @media (max-width: 600px) {
      ::v-deep .bs-data-table-wrapper .bs-data-table tr > :first-child {
        padding-left: 16px !important;
      }
    }

    // The export button sits in the header row: that cell has no vertical
    // padding, so the row keeps the height of every header row.
    &.activity-list--nested-export {
      ::v-deep
        .bs-data-table-wrapper
        .bs-data-table
        th.activity-list__export-head {
        padding-top: 0 !important;
        padding-bottom: 0 !important;
      }
    }

    .activity-list__pager {
      padding: 4px 16px;
      border-top: 1px solid var(--gray-300);
    }

    .activity-list__message {
      padding: 24px 16px;
      border: 0;
      border-radius: 0;
    }
  }

  &__header {
    display: flex;
    flex-wrap: wrap;
    align-items: flex-start;
    justify-content: space-between;
    gap: 16px;
    margin-bottom: 16px;
  }

  // The export is always at the right end of the line of the title: the
  // heading takes the room that is left and wraps its own text (a long hint
  // must not push the actions down onto a line of their own), the actions keep
  // their size and their right edge.
  &__actions {
    display: flex;
    flex: none;
    flex-wrap: wrap;
    align-items: center;
    justify-content: flex-end;
    gap: 8px 16px;
    margin-left: auto;
  }

  &__heading {
    display: flex;
    flex: 1 1 320px;
    min-width: 0;
    align-items: flex-start;
    gap: 12px;
  }

  &__title {
    margin: 0;
    font-size: 1.125rem;
    font-weight: 600;
    line-height: 1.4;
    color: var(--gray-900);

    // Focused by the page after "Users" or a click on a bar.
    &:focus-visible {
      outline: 2px solid var(--v-accent-base);
      outline-offset: 1px;
    }
  }

  &__hint {
    margin: 4px 0 0;
    font-size: 0.875rem;
    color: var(--gray-700);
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
