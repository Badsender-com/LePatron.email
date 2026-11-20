<script>
import { Download } from 'lucide-vue';
import { activityExportHref } from '~/helpers/activity.js';

// The CSV export of a list of the Activity page: a discreet link to the
// server's download of the same list, with the filters now on screen. A plain
// link (the browser sends the session and saves the file as the server names
// it), not a request of the page: the list is streamed, never loaded here.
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
  <!-- @click.stop: inside a row of a table, a click must not fold the row. -->
  <a
    :href="href"
    download
    class="activity-export"
    :aria-label="$t('activity.exportCsvOf', { list })"
    @click.stop
  >
    <lucide-download :size="16" aria-hidden="true" />
    <span>{{ $t('activity.exportCsv') }}</span>
  </a>
</template>

<style lang="scss" scoped>
.activity-export {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  padding: 4px 8px;
  font-size: 0.875rem;
  font-weight: 500;
  color: var(--gray-700);
  text-decoration: none;
  white-space: nowrap;
  border-radius: 4px;
  box-shadow: none;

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
