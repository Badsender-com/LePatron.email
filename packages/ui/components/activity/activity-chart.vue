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
    // The bar of the picked category, -1 for none: the others fade. A click on
    // a bar says its category by `select`; the keyboard picks in the table.
    selectedIndex: { type: Number, default: -1 },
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
    selectedIndex: 'highlight',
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
    // The colour a dataset names, as the page shows it: a CSS variable of the
    // theme (`var(--v-accent-base)`, what METRICS holds) is read from the page,
    // so that the chart follows the brand colours; a theme colour name
    // (`accent`) reads its base; `#rrggbb` is used as it is. The lightened
    // brand colour of the custom blocks (`--metric-custom-blocks`) comes back
    // from the page as `color-mix(in srgb, #rrggbb N%, white)` (on one line or
    // several, as the stylesheet is written) where the
    // browser knows it, and is mixed here, the canvas being given a plain
    // colour whatever the browser.
    themeColor(name) {
      if (/^#[0-9a-f]{6}$/i.test(name)) return name;
      const variable = /^var\((--[\w-]+)\)$/.exec(name);
      const value = getComputedStyle(this.$el)
        .getPropertyValue(variable ? variable[1] : `--v-${name}-base`)
        .trim();
      const mixed = /^color-mix\(\s*in srgb,\s*#([0-9a-f]{6})\s+(\d+(?:\.\d+)?)%,\s*white\s*\)$/i.exec(
        value
      );
      if (!mixed) return value;
      const share = Number(mixed[2]) / 100;
      const channels = [0, 2, 4].map((at) =>
        Math.round(
          parseInt(mixed[1].slice(at, at + 2), 16) * share + 255 * (1 - share)
        )
      );
      return `#${channels
        .map((c) => c.toString(16).padStart(2, '0'))
        .join('')}`;
    },
    // A theme colour as `rgba()`, to fade the bars that are not picked.
    fade(color, alpha) {
      const hex = /^#([0-9a-f]{6})$/i.exec(color);
      if (!hex) return color;
      const [r, g, b] = [0, 2, 4].map((at) =>
        parseInt(hex[1].slice(at, at + 2), 16)
      );
      return `rgba(${r}, ${g}, ${b}, ${alpha})`;
    },
    reducedMotion() {
      return Boolean(
        window.matchMedia &&
          window.matchMedia('(prefers-reduced-motion: reduce)').matches
      );
    },
    // One colour per bar: the picked one in full, the rest faded.
    barColors(set) {
      const color = this.themeColor(set.color || 'accent');
      if (this.type !== 'bar' || this.selectedIndex < 0) return color;
      return set.data.map((_, index) =>
        index === this.selectedIndex ? color : this.fade(color, 0.7)
      );
    },
    highlight() {
      if (!this.chart) return;
      this.chart.data.datasets.forEach((dataset, index) => {
        dataset.backgroundColor = this.barColors(this.datasets[index]);
      });
      this.chart.update('none');
    },
    pick(event, elements, chart) {
      const hit = chart.getElementsAtEventForMode(
        event,
        'index',
        { intersect: false },
        false
      );
      if (hit.length) this.$emit('select', hit[0].index);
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
            backgroundColor: this.barColors(set),
            borderColor: this.themeColor(set.color || 'accent'),
            borderRadius: this.type === 'bar' ? 4 : 0,
          })),
        },
        options: {
          responsive: true,
          maintainAspectRatio: false,
          animation: this.reducedMotion() ? false : { duration: 200 },
          onClick: (event, elements, chart) =>
            this.pick(event, elements, chart),
          onHover: (event, elements, chart) => {
            chart.canvas.style.cursor =
              this.type === 'bar' && elements.length ? 'pointer' : '';
          },
          font: { family: style.fontFamily },
          color: textColor,
          plugins: {
            legend: {
              position: 'bottom',
              labels: {
                // A picked bar must not turn the swatch into its faded colour.
                generateLabels: (chart) =>
                  chart.constructor.defaults.plugins.legend.labels
                    .generateLabels(chart)
                    .map((label) => ({
                      ...label,
                      fillStyle: this.themeColor(
                        this.datasets[label.datasetIndex].color || 'accent'
                      ),
                    })),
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
                x: {
                  // A long history has more months than the width holds: the
                  // labels are spaced out, never drawn on top of each other.
                  ticks: {
                    color: textColor,
                    autoSkip: true,
                    autoSkipPadding: 12,
                    maxRotation: 45,
                  },
                  grid: { display: false },
                },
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
