<script>
// The one chart component of the app (ADR 0030): chart.js 4 behind a single
// wrapper that registers bars, lines and doughnuts only. The library is
// imported when the chart is drawn, so its code lives in a chunk of its own,
// fetched by the routes that draw a chart and never part of the main bundle.

// Registering is global to chart.js: done once, for every chart drawn.
let registered = null;
function loadChartJs() {
  if (!registered) {
    registered = import(/* webpackChunkName: "chart-js" */ 'chart.js').then(
      (chartJs) => {
        const {
          Chart,
          BarController,
          BarElement,
          LineController,
          LineElement,
          PointElement,
          DoughnutController,
          ArcElement,
          CategoryScale,
          LinearScale,
          Tooltip,
          Legend,
        } = chartJs;
        Chart.register(
          BarController,
          BarElement,
          LineController,
          LineElement,
          PointElement,
          DoughnutController,
          ArcElement,
          CategoryScale,
          LinearScale,
          Tooltip,
          Legend
        );
        return Chart;
      }
    );
  }
  return registered;
}

export default {
  name: 'ActivityChart',
  props: {
    type: {
      type: String,
      default: 'bar',
      validator: (value) => ['bar', 'line', 'doughnut'].includes(value),
    },
    // The category of every point, eg. the months.
    labels: { type: Array, required: true },
    // [{ label, data: number[], color }], `color` naming a theme colour
    // ('accent', 'secondary', ...), read from the theme's CSS variables so
    // the chart follows the white-label colours.
    datasets: { type: Array, required: true },
    // The chart in words, for those who cannot see it.
    alternative: { type: String, required: true },
    caption: { type: String, default: '' },
    categoryLabel: { type: String, default: '' },
    height: { type: Number, default: 320 },
    // Formats a value for the data table and the tooltips.
    formatValue: { type: Function, default: (value) => String(value) },
  },
  data: () => ({ chart: null, destroyed: false, uid: '' }),
  computed: {
    rows() {
      return this.labels.map((label, index) => ({
        label,
        values: this.datasets.map((set) => this.formatValue(set.data[index])),
      }));
    },
  },
  watch: {
    labels: 'refresh',
    datasets: { handler: 'refresh', deep: true },
  },
  created() {
    this.uid = `activity-chart-${this._uid}`;
  },
  async mounted() {
    const Chart = await loadChartJs();
    // The component may be gone while the library was loading.
    if (this.destroyed) return;
    this.chart = new Chart(this.$refs.canvas, this.config());
  },
  beforeDestroy() {
    this.destroyed = true;
    if (this.chart) this.chart.destroy();
    this.chart = null;
  },
  methods: {
    // The value of a theme colour, `--v-<name>-base`, as the page shows it.
    themeColor(name) {
      return getComputedStyle(this.$el)
        .getPropertyValue(`--v-${name}-base`)
        .trim();
    },
    config() {
      const style = getComputedStyle(this.$el);
      const textColor = style.color;
      const gridColor = style.getPropertyValue('--v-secondary-lighten5').trim();
      const isDoughnut = this.type === 'doughnut';
      return {
        type: this.type,
        data: {
          labels: this.labels,
          datasets: this.datasets.map((set) => ({
            label: set.label,
            data: set.data,
            backgroundColor: this.themeColor(set.color || 'accent'),
            borderColor: this.themeColor(set.color || 'accent'),
            borderRadius: this.type === 'bar' ? 4 : 0,
          })),
        },
        options: {
          responsive: true,
          maintainAspectRatio: false,
          animation: { duration: 200 },
          font: { family: style.fontFamily },
          color: textColor,
          plugins: {
            legend: {
              position: 'bottom',
              labels: {
                color: textColor,
                padding: 20,
                boxWidth: 12,
                boxHeight: 12,
              },
            },
            tooltip: {
              callbacks: {
                label: (item) =>
                  `${item.dataset.label}: ${this.formatValue(
                    item.parsed.y ?? item.parsed
                  )}`,
              },
            },
          },
          scales: isDoughnut
            ? {}
            : {
                x: { ticks: { color: textColor }, grid: { display: false } },
                y: {
                  beginAtZero: true,
                  ticks: { color: textColor, precision: 0 },
                  grid: { color: gridColor },
                },
              },
        },
      };
    },
    refresh() {
      if (!this.chart) return;
      this.chart.destroy();
      this.chart = new this.chart.constructor(this.$refs.canvas, this.config());
    },
  },
};
</script>

<template>
  <div class="activity-chart">
    <div class="activity-chart__canvas" :style="{ height: `${height}px` }">
      <canvas
        ref="canvas"
        role="img"
        :aria-label="caption"
        :aria-describedby="`${uid}-description`"
      />
    </div>
    <!-- The same figures as a table: the chart is read without its colours,
         and by a screen reader. -->
    <p
      :id="`${uid}-description`"
      class="activity-chart__table"
      v-text="alternative"
    />
    <table class="activity-chart__table">
      <caption v-text="caption" />
      <thead>
        <tr>
          <th scope="col">{{ categoryLabel }}</th>
          <th v-for="set in datasets" :key="set.label" scope="col">
            {{ set.label }}
          </th>
        </tr>
      </thead>
      <tbody>
        <tr v-for="row in rows" :key="row.label">
          <th scope="row">{{ row.label }}</th>
          <td v-for="(value, index) in row.values" :key="index">
            {{ value }}
          </td>
        </tr>
      </tbody>
    </table>
  </div>
</template>

<style scoped>
.activity-chart__canvas {
  position: relative;
  width: 100%;
}

/* Hidden from the eye, read by assistive technology. */
.activity-chart__table {
  position: absolute;
  width: 1px;
  height: 1px;
  margin: -1px;
  padding: 0;
  overflow: hidden;
  clip: rect(0, 0, 0, 0);
  white-space: nowrap;
  border: 0;
}
</style>
