import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const chartEntry = fileURLToPath(new URL('./browserCharts.js', import.meta.url))
const geometryPrefix = '\0ergo-geometry:'

// Отдельные точки входа ApexCharts используют один экземпляр ядра.
export const chartGroups = [
  { name: 'apex_core', test: /[\\/]apexcharts[\\/]dist[\\/]core\.esm\.js$/ },
  { name: 'apex_features', test: /[\\/]apexcharts[\\/]dist[\\/]features[\\/]/ },
  { name: 'apex_types', test: /[\\/]apexcharts[\\/]dist[\\/][^\\/]+\.esm\.js$/ },
  { name: 'echarts_types', test: /[\\/]echarts[\\/]lib[\\/]chart[\\/]/ },
].map((group, index) => ({ ...group, priority: 10 - index, includeDependenciesRecursively: false }))

export function clientAssets() {
  return {
    name: 'ergo-client-assets',
    apply: 'build',
    enforce: 'pre',
    resolveId(id) {
      if (id === 'vue3-apexcharts') return chartEntry
    },
    // Карты загружаются по запросу. Сохраняем JSON отдельным кэшируемым ресурсом.
    resolveDynamicImport(id, importer) {
      if (typeof id !== 'string' || !importer || !id.startsWith('.') || !id.includes('/geography/') || !id.endsWith('.json')) return
      const file = path.resolve(path.dirname(importer), id)
      if (fs.statSync(file, { throwIfNoEntry: false })?.size > 500_000) return geometryPrefix + file + '.js'
    },
    load(id) {
      if (!id.startsWith(geometryPrefix)) return
      const file = id.slice(geometryPrefix.length, -3)
      this.addWatchFile(file)
      const source = fs.readFileSync(file, 'utf8')
      JSON.parse(source)
      const asset = this.emitFile({ type: 'asset', name: path.basename(file), source })
      return [
        'const response = await fetch(import.meta.ROLLUP_FILE_URL_' + asset + ')',
        'if (!response.ok) throw new Error("HTTP " + response.status)',
        'export default await response.json()',
      ].join('\n')
    },
  }
}
