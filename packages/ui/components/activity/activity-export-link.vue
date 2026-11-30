<script>
import { Download } from 'lucide-vue';
import { activityExportHref } from '~/helpers/activity.js';

// The CSV export of a list of the Activity page: an icon button, on the right
// of the header of the list, that downloads what the list shows (the server
// streams it, with the filters now on screen). A plain link (the browser sends
// the session and saves the file as the server names it), not a request of the
// page: the list is never loaded here. One look for every list: the visible
// name is a tooltip, on hover and on focus; the accessible name carries the
// list, so the month of a month's emails.
export default {
  name: 'ActivityExportLink',
  components: { LucideDownload: Download },
  props: {
    // The download route of the list, and the filters it is read with.
    route: { type: String, required: true },
    params: { type: Object, default: () => ({}) },
    // The name of the list, for a screen reader.
    list: { type: String, required: true },
  },
  computed: {
    href() {
      return activityExportHref(this.route, this.params);
    },
  },
};
</script>

<template>
  <v-tooltip bottom open-on-focus>
    <template #activator="{ on, attrs }">
      <!-- @click.stop: inside a row of a table, a click must not fold the row. -->
      <a
        :href="href"
        download
        class="activity-export"
        :aria-label="$t('activity.exportCsvOf', { list })"
        v-bind="attrs"
        v-on="on"
        @click.stop
      >
        <lucide-download :size="18" aria-hidden="true" />
      </a>
    </template>
    <span>{{ $t('activity.exportCsv') }}</span>
  </v-tooltip>
</template>

<style lang="scss" scoped>
// A discreet secondary button, the size and the look of the icon actions of
// the rows (bs-row-actions), with a border so that it reads as a button; 32px,
// which fits the 40px header row of a table without growing it.
.activity-export {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  flex: none;
  width: 32px;
  height: 32px;
  color: var(--gray-700);
  text-decoration: none;
  background: transparent;
  border: 1px solid var(--gray-300);
  border-radius: var(--r-sm);
  box-shadow: none;
  transition: background 0.2s ease-out, color 0.2s ease-out;

  &:hover {
    color: var(--v-primary-base);
    background: var(--gray-100);
  }

  &:focus-visible {
    outline: 2px solid var(--v-accent-base);
    outline-offset: 1px;
  }
}
</style>
