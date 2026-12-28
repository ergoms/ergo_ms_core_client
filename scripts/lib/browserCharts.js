// Клиенту нужны все типы графиков и экспорт, но серверный рендерер ему не нужен.
// Семейства регистрируют и родственные типы, например line включает area и scatter.
import 'apexcharts/features/all'
import 'apexcharts/line'
import 'apexcharts/bar'
import 'apexcharts/candlestick'
import 'apexcharts/violin'
import 'apexcharts/pie'
import 'apexcharts/radialBar'
import 'apexcharts/radar'
import 'apexcharts/heatmap'
import 'apexcharts/treemap'
import 'apexcharts/unit'
import 'apexcharts/sunburst'

export { default } from 'vue3-apexcharts/core'
