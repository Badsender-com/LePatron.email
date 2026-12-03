<script>
import BsDataTable from '~/components/data-table/bs-data-table.vue';
import { canonicalTypeLabelKey } from '~/helpers/taxonomy.js';
import { Tags, Pencil, Trash2, AlertTriangle } from 'lucide-vue';

export default {
  name: 'BsTaxonomyTable',
  components: {
    BsDataTable,
    LucideTags: Tags,
    LucidePencil: Pencil,
    LucideTrash2: Trash2,
    LucideAlertTriangle: AlertTriangle,
  },
  props: {
    items: { type: Array, default: () => [] },
    loading: { type: Boolean, default: false },
    // The empty slot has to tell the two apart: "you have none" and "we could
    // not read them" lead to opposite actions.
    loadError: { type: Boolean, default: false },
    // The email type maps a value onto the doctrine's six types; any other
    // dimension shows the value's own identifier.
    isEmailType: { type: Boolean, default: true },
    // False on a deactivated dimension: the server refuses it a new value.
    canCreate: { type: Boolean, default: true },
    // The role of the dimension (ADR-0023), if any: its values then carry a
    // normalised code, shown so the admin sees which ones lack it.
    role: { type: String, default: null },
  },
  computed: {
    wording() {
      return this.isEmailType ? 'taxonomy' : 'taxonomy.values';
    },
    headers() {
      const headers = [
        { text: this.$t('taxonomy.table.label'), value: 'label' },
      ];

      // Dropped below `lg` as a readability choice, not because anything breaks:
      // Vuetify's own wrapper scrolls horizontally, so the columns past the edge
      // are reachable — just not visibly, since the scrollbar is an overlay. A
      // settings table you have to scroll sideways to reach the delete button is
      // a poor screen, and the definition is the column that can go: it is
      // truncated to a single line here, and reading it in full means opening the
      // row anyway.
      if (this.$vuetify.breakpoint.lgAndUp) {
        headers.push({
          text: this.$t('taxonomy.table.description'),
          value: 'description',
          sortable: false,
        });
      }

      headers.push(
        {
          text: this.isEmailType
            ? this.$t('taxonomy.table.canonicalType')
            : this.$t('taxonomy.values.form.identifier'),
          value: 'canonicalType',
        },
        ...(this.role
          ? [{ text: this.$t('taxonomy.table.code'), value: 'code' }]
          : []),
        { text: this.$t('taxonomy.table.order'), value: 'order' },
        { text: this.$t('taxonomy.table.isActive'), value: 'isActive' },
        {
          text: this.$t('global.actions'),
          value: 'actions',
          sortable: false,
          align: 'right',
        }
      );

      return headers;
    },
    // A language or country code reads in capitals, as the guideline asks; a
    // locale keeps its stored case, which BCP 47 gives a meaning: fr-BE.
    codeClass() {
      return this.role === 'locale'
        ? 'text--secondary'
        : 'text-uppercase text--secondary';
    },
  },
  methods: {
    canonicalTypeLabel(item) {
      const key = canonicalTypeLabelKey(item.canonicalType);
      // An unknown value is shown as-is rather than as a missing i18n key: the
      // server accepts any string here on purpose.
      return key ? this.$t(key) : item.canonicalType;
    },
  },
};
</script>

<template>
  <bs-data-table
    :headers="headers"
    :items="items"
    :loading="loading"
    clickable
    @click:row="$emit('edit', $event)"
  >
    <template #item.label="{ item }">
      <span class="taxonomy-table__label">{{ item.label }}</span>
    </template>

    <template #item.description="{ item }">
      <span
        v-if="item.description"
        class="taxonomy-table__description"
        :title="item.description"
      >
        {{ item.description }}
      </span>
      <span v-else class="taxonomy-table__empty-cell">—</span>
    </template>

    <template #item.canonicalType="{ item }">
      <code v-if="item.canonicalType && !isEmailType">
        {{ item.canonicalType }}
      </code>
      <v-chip v-else-if="item.canonicalType" small outlined color="accent">
        {{ canonicalTypeLabel(item) }}
      </v-chip>
      <span v-else class="taxonomy-table__empty-cell">—</span>
    </template>

    <template #item.code="{ item }">
      <span v-if="item.code" :class="codeClass">
        {{ item.code }}
      </span>
      <v-chip v-else x-small outlined>
        {{ $t('taxonomy.table.noCode') }}
      </v-chip>
    </template>

    <template #item.isActive="{ item }">
      <v-chip
        small
        :color="item.isActive ? 'success' : 'grey'"
        :outlined="!item.isActive"
        :dark="item.isActive"
      >
        {{ item.isActive ? $t('taxonomy.active') : $t('taxonomy.inactive') }}
      </v-chip>
    </template>

    <template #item.actions="{ item }">
      <div class="d-flex align-center justify-end">
        <v-tooltip bottom>
          <template #activator="{ on, attrs }">
            <v-btn
              icon
              small
              v-bind="attrs"
              v-on="on"
              @click.stop="$emit('edit', item)"
            >
              <lucide-pencil :size="18" />
            </v-btn>
          </template>
          <span>{{ $t('global.edit') }}</span>
        </v-tooltip>
        <v-tooltip bottom>
          <template #activator="{ on, attrs }">
            <v-btn
              icon
              small
              v-bind="attrs"
              v-on="on"
              @click.stop="$emit('delete', item)"
            >
              <lucide-trash2 :size="18" class="error--text" />
            </v-btn>
          </template>
          <span>{{ $t('global.delete') }}</span>
        </v-tooltip>
      </div>
    </template>

    <template #no-data>
      <div v-if="loadError" class="text-center pa-6">
        <lucide-alert-triangle :size="48" class="error--text" />
        <p class="text-body-1 grey--text text--darken-2 mt-4 mb-1">
          {{ $t(`${wording}.loadError.title`) }}
        </p>
        <p class="text-body-2 grey--text text--darken-1">
          {{ $t('taxonomy.loadError.description') }}
        </p>
        <v-btn color="accent" elevation="0" @click="$emit('retry')">
          {{ $t('taxonomy.loadError.action') }}
        </v-btn>
      </div>
      <div v-else class="text-center pa-6">
        <lucide-tags :size="48" class="grey--text text--lighten-1" />
        <p class="text-body-1 grey--text mt-4 mb-1">
          {{ $t(`${wording}.empty.title`) }}
        </p>
        <p class="text-body-2 grey--text text--darken-1">
          {{ $t(`${wording}.empty.description`) }}
        </p>
        <div class="d-flex justify-center flex-wrap" style="gap: 0.5rem">
          <v-btn
            color="accent"
            elevation="0"
            :disabled="!canCreate"
            @click="$emit('create')"
          >
            {{ $t(`${wording}.empty.action`) }}
          </v-btn>
          <!-- The likeliest reason this screen is empty: a company created
               before the defaults were seeded. Offering the rebuild here, where
               the user actually is, rather than only in the page header. -->
          <v-btn
            v-if="isEmailType"
            color="accent"
            outlined
            @click="$emit('restore-defaults')"
          >
            {{ $t('taxonomy.defaults.action') }}
          </v-btn>
        </div>
      </div>
    </template>
  </bs-data-table>
</template>

<style lang="scss" scoped>
.taxonomy-table {
  &__label {
    display: block;
    // Without this the column collapses to its narrowest word and a two-word
    // label stacks over three lines.
    min-width: 11rem;
  }

  &__description {
    display: block;
    max-width: 18rem;
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
    color: var(--gray-700);
  }

  &__empty-cell {
    // --gray-500 would sit under the AA contrast threshold; the dash carries no
    // information anyway, but it should still be readable.
    color: var(--gray-700);
  }
}
</style>
