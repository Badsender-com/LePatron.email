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
      const color =
        this.spec.color === 'neutral'
          ? 'var(--gray-800)'
          : `var(--v-${this.spec.color}-base)`;
      return { color, width: `${this.size}px`, height: `${this.size}px` };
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

  // The soft tint: the colour of the metric at low opacity.
  &::before {
    content: '';
    position: absolute;
    inset: 0;
    border-radius: 50%;
    background: currentColor;
    opacity: 0.12;
  }

  // The theme greys the glyph: it takes the colour of the metric.
  ::v-deep .v-icon {
    position: relative;
    color: inherit !important;
  }
}
</style>
