<script>
import { METRICS } from '~/helpers/activity.js';

// The icon of a metric of the Activity page, in a soft circle of its colour.
// Decorative: the text next to it is the name of the metric.
export default {
  name: 'ActivityMetricIcon',
  props: {
    metric: {
      type: String,
      required: true,
      validator: (value) => value in METRICS,
    },
    // The diameter of the circle, in px.
    size: { type: Number, default: 36 },
  },
  computed: {
    spec() {
      return METRICS[this.metric];
    },
    style() {
      return {
        '--metric-color': this.spec.color,
        width: `${this.size}px`,
        height: `${this.size}px`,
      };
    },
  },
};
</script>

<template>
  <span class="activity-metric-icon" :style="style" aria-hidden="true">
    <v-icon :size="Math.round(size * 0.55)">
      {{ spec.icon }}
    </v-icon>
  </span>
</template>

<style lang="scss" scoped>
.activity-metric-icon {
  position: relative;
  display: inline-flex;
  flex: none;
  align-items: center;
  justify-content: center;

  // The pastille carries the colour of the metric (its base token, at a
  // soft opacity); the glyph is in the ink of the page, so that it stays
  // readable whatever the colour.
  &::before {
    content: '';
    position: absolute;
    inset: 0;
    border-radius: 50%;
    background: var(--metric-color);
    opacity: 0.2;
  }

  ::v-deep .v-icon {
    position: relative;
    color: var(--gray-900) !important;
  }
}
</style>
