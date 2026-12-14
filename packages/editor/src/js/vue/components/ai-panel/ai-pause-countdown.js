'use strict';

/**
 * The countdown of a pause on the AI rate limit (ADR 0011), for the steps of
 * a correction: from the hour the session gives (`state.resumesAt`), or from
 * its delay (`state.pausedFor`), in seconds. Announces the pause as it
 * starts. Needs `state` and `t` on the component.
 */
module.exports = {
  data: () => ({
    now: Date.now(),
    pauseEnds: null,
    pauseTimer: null,
  }),
  computed: {
    pauseSeconds() {
      if (!this.pauseEnds) return this.state.pausedFor;
      return Math.max(0, Math.ceil((this.pauseEnds - this.now) / 1000));
    },
  },
  watch: {
    'state.pausedFor'(seconds) {
      this.followPause();
      if (seconds) {
        this.$emit(
          'announce',
          this.t('ai-panel-correction-paused', { seconds })
        );
      }
    },
    'state.resumesAt'() {
      this.followPause();
    },
  },
  mounted() {
    this.followPause();
  },
  beforeDestroy() {
    clearInterval(this.pauseTimer);
  },
  methods: {
    followPause() {
      const { pausedFor, resumesAt } = this.state;
      clearInterval(this.pauseTimer);
      this.pauseTimer = null;
      if (!pausedFor) {
        this.pauseEnds = null;
        return;
      }
      this.now = Date.now();
      this.pauseEnds = resumesAt
        ? new Date(resumesAt).getTime()
        : this.now + pausedFor * 1000;
      this.pauseTimer = setInterval(() => {
        this.now = Date.now();
      }, 1000);
    },
  },
};
