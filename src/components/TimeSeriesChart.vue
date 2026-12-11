<template>
  <div class="time-series-chart">
    <slot :option="chartOption" />
    <details v-if="hasTable" class="time-series-chart__details" @toggle="tableOpen = $event.target.open">
      <summary>{{ tableLabel }}</summary>
      <div v-if="tableOpen" class="time-series-chart__scroll" tabindex="0" role="region" :aria-label="tableLabel">
        <table>
          <thead>
            <tr>
              <th scope="col">{{ periodLabel }}</th>
              <th v-for="column in columns" :key="column.index" scope="col">{{ column.label }}</th>
            </tr>
          </thead>
          <tbody>
            <tr v-for="(period, index) in periods" :key="index">
              <th scope="row">{{ formatPeriod(period) }}</th>
              <td v-for="column in columns" :key="column.index">{{ formatCell(column, index) }}</td>
            </tr>
          </tbody>
        </table>
      </div>
    </details>
  </div>
</template>

<script setup>
import { computed, ref } from 'vue'

const props = defineProps({
  option: { type: Object, required: true },
  tableLabel: { type: String, default: '' },
  periodLabel: { type: String, default: '' },
  emptyValue: { type: String, default: '—' },
  formatPeriod: { type: Function, default: String },
  formatValue: { type: Function, default: null },
  seriesLabel: { type: Function, default: (series) => series.name },
})

const tableOpen = ref(false)
const periods = computed(() => props.option.xAxis?.data || [])
const columns = computed(() => (props.option.series || []).flatMap((series, index) => (
  series.type === 'line' && !series.silent
    ? [{ index, label: props.seriesLabel(series), data: series.data || [] }]
    : []
)))
const hasTable = computed(() => Boolean(props.tableLabel) && periods.value.length > 0 && columns.value.length > 0)

function formatCell(column, index) {
  const entry = column.data[index]
  const value = entry != null && typeof entry === 'object' ? entry.value : entry
  if (value == null || !Number.isFinite(Number(value))) return props.emptyValue
  const formatter = props.formatValue || props.option.yAxis?.axisLabel?.formatter
  return typeof formatter === 'function' ? formatter(value) : value
}

const chartOption = computed(() => {
  const { tooltip, series, yAxis } = props.option
  const gridLine = yAxis?.splitLine?.lineStyle
  return {
    ...props.option,
    tooltip: tooltip?.trigger === 'axis'
      ? { ...tooltip, axisPointer: { ...tooltip.axisPointer, type: 'cross' } }
      : tooltip,
    yAxis: gridLine ? { ...yAxis, splitLine: { ...yAxis.splitLine, lineStyle: { ...gridLine, type: 'solid' } } } : yAxis,
    series: series?.map((row) => {
      if (row.type !== 'line' || row.silent) return row
      const forecast = ['dashed', 'dotted'].includes(row.lineStyle?.type)
      return {
        ...row,
        connectNulls: false,
        ...(!forecast && !row.stack ? { showSymbol: true, symbol: 'circle', symbolSize: 8 } : {}),
        lineStyle: { ...row.lineStyle, width: 2, cap: 'round', join: 'round' },
      }
    }),
  }
})
</script>

<style scoped>
.time-series-chart { display: flex; flex: 1 1 auto; flex-direction: column; min-width: 0; }
.time-series-chart__details { margin-top: 0.5rem; }
.time-series-chart__details summary { cursor: pointer; }
.time-series-chart__scroll { overflow: auto; max-height: 22rem; margin-top: 0.5rem; }
.time-series-chart table { width: 100%; border-collapse: collapse; font-variant-numeric: tabular-nums; }
.time-series-chart :is(th, td) { padding: 0.25rem 0.5rem; text-align: end; }
.time-series-chart tr > :first-child { text-align: start; }
.time-series-chart thead { position: sticky; top: 0; background: var(--ui-surface); }
</style>
