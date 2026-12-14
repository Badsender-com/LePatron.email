<script>
import { Info } from 'lucide-vue';

// What a figure or a filter of the Activity page means, kept out of the page
// and shown where it applies: a small info icon that opens a tooltip on hover
// and on keyboard focus. The text is also in the page, hidden, and tied to the
// icon (`aria-describedby`), since a tooltip is not read by every screen
// reader. Several texts read as several paragraphs.
export default {
  name: 'ActivityInfoTip',
  components: { LucideInfo: Info },
  props: {
    // One text, or several read in order.
    text: { type: [String, Array], required: true },
    // The accessible name of the icon: what it explains.
    label: { type: String, required: true },
  },
  computed: {
    texts() {
      return [].concat(this.text).filter(Boolean);
    },
    // Unique on the page, for `aria-describedby`.
    describedId() {
      return `activity-info-tip-${this._uid}`;
    },
  },
};
</script>

<template>
  <span v-if="texts.length" class="activity-info-tip">
    <v-tooltip bottom open-on-focus max-width="280">
      <template #activator="{ on, attrs }">
        <button
          type="button"
          class="activity-info-tip__button"
          :aria-label="label"
          :aria-describedby="describedId"
          v-bind="attrs"
          v-on="on"
          @click.stop.prevent
        >
          <lucide-info :size="16" aria-hidden="true" />
        </button>
      </template>
      <span class="activity-info-tip__content">
        <span v-for="(line, index) in texts" :key="index">{{ line }}</span>
      </span>
    </v-tooltip>
    <span :id="describedId" class="bs-visually-hidden">{{
      texts.join(' ')
    }}</span>
  </span>
</template>

<style lang="scss" scoped>
.activity-info-tip {
  display: inline-flex;
  align-items: center;
  vertical-align: middle;

  // Quiet at rest, the ink of the page on hover, the focus ring of the app.
  &__button {
    display: inline-flex;
    align-items: center;
    justify-content: center;
    width: 24px;
    height: 24px;
    padding: 0;
    color: var(--gray-700);
    background: transparent;
    border: 0;
    border-radius: var(--r-sm);
    cursor: help;

    &:hover {
      color: var(--gray-900);
    }

    &:focus-visible {
      outline: 2px solid var(--v-accent-base);
      outline-offset: 1px;
    }
  }

  &__content {
    display: flex;
    flex-direction: column;
    gap: 6px;
  }
}
</style>
