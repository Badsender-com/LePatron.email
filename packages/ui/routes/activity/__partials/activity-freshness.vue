<script>
import { RefreshCw } from 'lucide-vue';
import ActivityInfoTip from '~/components/activity/activity-info-tip.vue';
import { formatDateTime } from '~/helpers/activity.js';

// How fresh the figures of the Platform view are, in the header of the page,
// next to its title (ADR 0030): "up to date as of <date>", what that means in
// a tooltip, and a discreet icon button that recomputes the rollups. The view
// owns the figures and the refresh: this line shows them and asks for a
// refresh (`refresh`). Never computed, it says so and offers to compute them
// with the same button.
export default {
  name: 'ActivityFreshness',
  components: { ActivityInfoTip, LucideRefreshCw: RefreshCw },
  props: {
    // When the rollups were computed, or null.
    computedAt: { type: String, default: null },
    // From which month the rollups hold figures, said when older months are
    // missing; '' otherwise.
    historyText: { type: String, default: '' },
    loading: { type: Boolean, default: false },
    failed: { type: Boolean, default: false },
    refreshing: { type: Boolean, default: false },
  },
  computed: {
    // Never computed: said once the view knows, not while it loads.
    never() {
      return !this.computedAt && !this.loading && !this.failed;
    },
    dateText() {
      return this.$t('activity.computedAt', {
        date: formatDateTime(this.computedAt, this.$i18n.locale),
      });
    },
    // The name of the button, in its tooltip and for a screen reader.
    actionText() {
      return this.never
        ? this.$t('activity.compute')
        : this.$t('activity.refresh');
    },
    infoTexts() {
      return this.never
        ? [this.$t('activity.neverComputedHint')]
        : [this.$t('activity.computedHint'), this.historyText];
    },
  },
};
</script>

<template>
  <div v-if="computedAt || never" class="activity-freshness">
    <span class="activity-freshness__text" aria-live="polite">
      {{ never ? $t('activity.neverComputed') : dateText }}
    </span>
    <activity-info-tip
      :text="infoTexts"
      :label="$t('activity.freshnessInfo')"
    />
    <v-tooltip bottom open-on-focus>
      <template #activator="{ on, attrs }">
        <v-btn
          icon
          small
          class="activity-freshness__refresh"
          :aria-label="actionText"
          :loading="refreshing"
          :disabled="refreshing"
          v-bind="attrs"
          v-on="on"
          @click="$emit('refresh')"
        >
          <lucide-refresh-cw :size="16" aria-hidden="true" />
        </v-btn>
      </template>
      <span>{{ actionText }}</span>
    </v-tooltip>
  </div>
</template>

<style lang="scss" scoped>
// Discreet: the small grey text of a caption, on the line of the title and
// sitting on its baseline (the header centres its items).
.activity-freshness {
  display: inline-flex;
  flex-wrap: wrap;
  align-self: flex-end;
  align-items: baseline;
  margin-bottom: 1px;
  gap: 2px;
  font-size: 0.8125rem;
  color: var(--gray-700);

  &__text {
    margin-right: 2px;
    white-space: nowrap;
  }

  &__refresh {
    color: var(--gray-700);

    &:focus-visible {
      outline: 2px solid var(--v-accent-base);
      outline-offset: 1px;
    }
  }
}
</style>
