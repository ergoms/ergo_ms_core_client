<template>
  <div class="document-viewer" :class="{ 'document-viewer--compact': compact }">
    <div v-if="showToolbar && !loading && !errorText" class="document-viewer__toolbar">
      <div v-if="kind === 'pdf'" class="document-viewer__nav">
        <HoverTooltip :text="t('components.documentViewer.prevPage')" wrap>
          <button type="button" class="document-viewer__icon-btn" :disabled="page <= 1" :aria-label="t('components.documentViewer.prevPage')" @click="goPage(page - pagesPerView)">
            <ChevronLeft :size="18" aria-hidden="true" />
          </button>
        </HoverTooltip>
        <span class="document-viewer__page">
          {{ pageLabel }}
        </span>
        <HoverTooltip :text="t('components.documentViewer.nextPage')" wrap>
          <button type="button" class="document-viewer__icon-btn" :disabled="!canNextPage" :aria-label="t('components.documentViewer.nextPage')" @click="goPage(page + pagesPerView)">
            <ChevronRight :size="18" aria-hidden="true" />
          </button>
        </HoverTooltip>
      </div>
      <div v-if="kind === 'pdf'" class="document-viewer__zoom">
        <HoverTooltip :text="t('components.documentViewer.zoomOut')" wrap>
          <button type="button" class="document-viewer__icon-btn" :disabled="zoom <= ZOOM_MIN" :aria-label="t('components.documentViewer.zoomOut')" @click="changeZoom(-ZOOM_STEP)">
            <ZoomOut :size="18" aria-hidden="true" />
          </button>
        </HoverTooltip>
        <span class="document-viewer__zoom-label">{{ zoomLabel }}</span>
        <HoverTooltip :text="t('components.documentViewer.zoomIn')" wrap>
          <button type="button" class="document-viewer__icon-btn" :disabled="zoom >= ZOOM_MAX" :aria-label="t('components.documentViewer.zoomIn')" @click="changeZoom(ZOOM_STEP)">
            <ZoomIn :size="18" aria-hidden="true" />
          </button>
        </HoverTooltip>
      </div>
      <div v-if="(kind === 'pdf' || kind === 'docx') && !compact" class="document-viewer__layout">
        <template v-if="kind === 'pdf'">
          <HoverTooltip :text="t('components.documentViewer.portrait')" wrap>
            <button type="button" class="document-viewer__icon-btn" :class="{ 'document-viewer__icon-btn--active': orientation === 'portrait' }" :aria-label="t('components.documentViewer.portrait')" :aria-pressed="orientation === 'portrait'" @click="orientation = 'portrait'">
              <RectangleVertical :size="18" aria-hidden="true" />
            </button>
          </HoverTooltip>
          <HoverTooltip :text="t('components.documentViewer.landscape')" wrap>
            <button type="button" class="document-viewer__icon-btn" :class="{ 'document-viewer__icon-btn--active': orientation === 'landscape' }" :aria-label="t('components.documentViewer.landscape')" :aria-pressed="orientation === 'landscape'" @click="orientation = 'landscape'">
              <RectangleHorizontal :size="18" aria-hidden="true" />
            </button>
          </HoverTooltip>
        </template>
        <HoverTooltip :text="t('components.documentViewer.pagesOne')" wrap>
          <button type="button" class="document-viewer__icon-btn" :class="{ 'document-viewer__icon-btn--active': pagesPerView === 1 }" :aria-label="t('components.documentViewer.pagesOne')" :aria-pressed="pagesPerView === 1" @click="pagesPerView = 1">
            <Square :size="18" aria-hidden="true" />
          </button>
        </HoverTooltip>
        <HoverTooltip :text="t('components.documentViewer.pagesTwo')" wrap>
          <button type="button" class="document-viewer__icon-btn" :class="{ 'document-viewer__icon-btn--active': pagesPerView === 2 }" :aria-label="t('components.documentViewer.pagesTwo')" :aria-pressed="pagesPerView === 2" @click="pagesPerView = 2">
            <Columns2 :size="18" aria-hidden="true" />
          </button>
        </HoverTooltip>
        <HoverTooltip :text="pagesOverflowLabel" wrap>
          <button type="button" class="document-viewer__icon-btn" :class="{ 'document-viewer__icon-btn--active': isDocxFitWidth || (kind === 'pdf' && pagesPerView === 4) }" :aria-label="pagesOverflowLabel" :aria-pressed="isDocxFitWidth || (kind === 'pdf' && pagesPerView === 4)" @click="setPagesOverflow">
            <LayoutGrid :size="18" aria-hidden="true" />
          </button>
        </HoverTooltip>
      </div>
      <DocumentViewerFind v-if="kind !== 'unsupported'" v-model="searchQuery" class="document-viewer__find" :current="searchIndex" :total="searchTotal" @next="stepSearch(1)" @prev="stepSearch(-1)"/>
      <HoverTooltip v-if="src" :text="t('components.documentViewer.download')" wrap>
        <button type="button" class="document-viewer__icon-btn" :aria-label="t('components.documentViewer.download')" @click="downloadFile">
          <Download :size="18" aria-hidden="true" />
        </button>
      </HoverTooltip>
    </div>

    <div ref="stageRef" class="document-viewer__stage">
      <div v-if="loading" class="document-viewer__state">
        <SpinnerLoading :loading-text="t('components.documentViewer.loading')" />
      </div>
      <div v-else-if="errorText" class="document-viewer__state document-viewer__state--error">
        <p class="mb-2">{{ errorText }}</p>
        <button v-if="src" type="button" class="ui-btn ui-btn--secondary" @click="downloadFile">
          {{ t('components.documentViewer.download') }}
        </button>
      </div>
      <div v-else-if="kind === 'pdf'" class="document-viewer__pdf" :class="`document-viewer__pdf--cols-${pdfCols}`">
        <div v-for="n in pageCount" :key="n" class="document-viewer__sheet" v-csp-style="canvasStyles[n - 1] || emptyStyle">
          <canvas class="document-viewer__canvas" :aria-label="pdfPageAria(n)"/>
          <div class="document-viewer__text"/>
        </div>
      </div>
      <div v-else-if="kind === 'docx'" ref="docxHost" class="document-viewer__docx" v-csp-style="docxFitStyle"/>
      <DocumentViewerSheet v-else-if="kind === 'xlsx'" :sheets="sheets" @rendered="runSearch(searchIndex)"/>
      <div v-else class="document-viewer__state">
        <p class="mb-2">{{ t('components.documentViewer.unsupported') }}</p>
        <button v-if="src" type="button" class="ui-btn ui-btn--primary" @click="downloadFile">
          {{ t('components.documentViewer.download') }}
        </button>
      </div>
    </div>
    <DocumentViewerPageHud :stage="stageRef" :host="docxHost" :active="kind === 'docx' && !loading && !errorText"/>
  </div>
</template>

<script setup>
import { computed, nextTick, onUnmounted, ref, watch } from 'vue'
import { ChevronLeft, ChevronRight, Columns2, Download, LayoutGrid, RectangleHorizontal, RectangleVertical, Square, ZoomIn, ZoomOut, } from '@lucide/vue'
import DocumentViewerFind from '@/components/DocumentViewerFind.vue'
import DocumentViewerPageHud from '@/components/DocumentViewerPageHud.vue'
import DocumentViewerSheet from '@/components/DocumentViewerSheet.vue'
import '@/components/documentViewerText.css'
import HoverTooltip from '@/components/HoverTooltip.vue'
import SpinnerLoading from '@/components/SpinnerLoading.vue'
import { useAppI18n } from '@/i18n/useAppI18n.js'
import { logError } from '@/js/utils/logError.js'
import { downloadMedia } from '@/js/utils/mediaDownload.js'
import { DOCUMENT_PREVIEW_KIND, detectDocumentPreviewKind, fetchMediaBlob, } from '@/js/utils/mediaPreview.js'
import { PDF_CSS_UNITS, fitPdfPageZoom, layoutColumns, pageRotation, pdfPageCssSize, waitForBox, } from '@/js/utils/documentViewerLayout.js'
import { countDocxPages, DOCX_PAGES_FIT_WIDTH, fitDocxToStage, renderDocxDocument } from '@/js/utils/documentViewerDocx.js'
import { applyDocumentSearch, collectSearchRanges, createDocumentSearchHighlights, scrollSearchRange } from '@/js/utils/documentViewerSearch.js'
import { readWorkbookSheets } from '@/js/utils/documentViewerXlsx.js'
import {
  bindViewerStage, handlePdfStageWheel, pdfHorizontalOffset, pdfPageFromScroll, pdfScrollTop,
  readPdfScrollPosition, revealPdfPage, unbindViewerStage, viewerCanvases,
} from '@/js/utils/documentViewerStage.js'

const ZOOM_MIN = 0.15
const ZOOM_MAX = 3
const ZOOM_STEP = 0.25
const STAGE_PAD = 24

const props = defineProps({
  src: {
    type: String,
    default: '',
  },
  filename: {
    type: String,
    default: '',
  },
  compact: {
    type: Boolean,
    default: false,
  },
  showToolbar: {
    type: Boolean,
    default: true,
  },
  trackPdfScroll: { type: Boolean, default: false },
  instantPdfNavigation: { type: Boolean, default: false },
  pdfFitLimit: { type: Number, default: 1 },
  highlight: { type: String, default: '' },
  additionalHighlights: { type: Array, default: () => [] },
  initialPage: { type: Number, default: 0 },
})
const emit = defineEmits(['pdf-scroll'])
const manualZoom = defineModel('pdfZoom', { type: Number, default: null })

const { t } = useAppI18n()
const loading = ref(false)
const errorText = ref('')
const kind = ref(DOCUMENT_PREVIEW_KIND.UNSUPPORTED)
const page = ref(1)
const pageCount = ref(1)
const pdfFitZoom = ref(1)
const zoom = computed(() => manualZoom.value ?? Math.min(pdfFitZoom.value, props.pdfFitLimit))
const orientation = ref('portrait')
const pagesPerView = ref(1)
const canvasStyles = ref([])
const emptyStyle = {}
const docxFitStyle = ref({})
const docxHost = ref(null)
const sheets = ref([])
const stageRef = ref(null)
const searchQuery = ref('')
const searchIndex = ref(0)
const searchTotal = ref(0)
const searchHighlights = createDocumentSearchHighlights()
let pdfDoc = null
let pdfRenderer = null
let docxNative = null
let loadToken = 0
let renderToken = 0
let initialPagePending = false
let resizeTimer = 0
let searchTimer = 0
let stageObserver = null
let pdfPageCss = null
let applyingFit = null
let lastScrollTop = null
let lastScrollLeft = null
let pdfScrollAnchor = null

const pdfScrollReady = computed(() => (
  kind.value === DOCUMENT_PREVIEW_KIND.PDF && !loading.value && !errorText.value && Boolean(canvasStyles.value.length)
))
const zoomLabel = computed(() => `${Math.round(zoom.value * 100)}%`)
const pdfCols = computed(() => layoutColumns(pagesPerView.value))
const isDocxFitWidth = computed(() => kind.value === DOCUMENT_PREVIEW_KIND.DOCX && (pagesPerView.value === DOCX_PAGES_FIT_WIDTH || pagesPerView.value >= 4))
const pagesOverflowLabel = computed(() => t(`components.documentViewer.${kind.value === DOCUMENT_PREVIEW_KIND.DOCX ? 'pagesFitWidth' : 'pagesFour'}`))
const pageEnd = computed(() => Math.min(pageCount.value, page.value + pdfCols.value - 1))
const canNextPage = computed(() => pageEnd.value < pageCount.value)
const pageLabel = computed(() => {
  if (pageEnd.value === page.value) {
    return t('components.documentViewer.pageOf', { current: page.value, total: pageCount.value })
  }
  return t('components.documentViewer.pageRangeOf', {
    from: page.value,
    to: pageEnd.value,
    total: pageCount.value,
  })
})
function pdfPageAria(n) {
  return t('components.documentViewer.pdfPage', { current: n, total: pageCount.value })
}

function goPage(next) {
  const behavior = props.instantPdfNavigation ? 'instant' : 'smooth'
  page.value = revealPdfPage(stageRef.value, next, pagesPerView.value, pageCount.value, behavior)
}

function getPdfScrollPosition() {
  if (!pdfScrollReady.value || !stageRef.value) return null
  const rowStart = pdfPageFromScroll(stageRef.value, pageCount.value, pagesPerView.value)
  return readPdfScrollPosition(stageRef.value, rowStart, pagesPerView.value)
}

function scrollToPdfPosition(position) {
  const stage = stageRef.value
  if (!pdfScrollReady.value || !stage) return
  const top = pdfScrollTop(stage, position, pagesPerView.value)
  if (top == null) return
  // При уменьшении масштаба конец короткого PDF может ограничить прокрутку.
  // Сохраняем запрошенную страницу, чтобы вернуться к ней при увеличении.
  pdfScrollAnchor = position
  const left = position.horizontal * (stage.scrollWidth - stage.clientWidth)
  if (Math.abs(stage.scrollTop - top) >= 1 || Math.abs(stage.scrollLeft - left) >= 1) {
    stage.scrollTo({ top, left, behavior: 'instant' })
  }
  if (lastScrollTop !== stage.scrollTop) {
    page.value = pdfPageFromScroll(stage, pageCount.value, pagesPerView.value)
  }
  lastScrollTop = stage.scrollTop
  lastScrollLeft = stage.scrollLeft
}

defineExpose({ pdfFitZoom, pdfScrollReady, getPdfScrollPosition, scrollToPdfPosition })

function onStageScroll() {
  const stage = stageRef.value
  if (kind.value !== DOCUMENT_PREVIEW_KIND.PDF || !stage) return
  const horizontal = lastScrollLeft !== stage.scrollLeft
  // На дробной высоте панели Chrome округляет нижнюю границу при движении вбок.
  const bottom = stage.scrollHeight - stage.clientHeight
  const atBottom = horizontal && lastScrollTop >= bottom - 1 && stage.scrollTop >= bottom - 1
  const vertical = !atBottom && lastScrollTop !== stage.scrollTop
  if (!vertical && !horizontal) return
  lastScrollTop = stage.scrollTop
  lastScrollLeft = stage.scrollLeft
  if (vertical) page.value = pdfPageFromScroll(stage, pageCount.value, pagesPerView.value)
  if (!props.trackPdfScroll || !pdfScrollReady.value) return

  // Сдвиг вбок на последней странице короткого PDF не должен перелистывать длинный.
  if (!vertical && pdfScrollAnchor) {
    pdfScrollAnchor = { ...pdfScrollAnchor, horizontal: pdfHorizontalOffset(stage) }
  } else {
    const position = readPdfScrollPosition(stage, page.value, pagesPerView.value)
    if (!position) return
    if (!horizontal && pdfScrollAnchor) position.horizontal = pdfScrollAnchor.horizontal
    pdfScrollAnchor = position
  }
  emit('pdf-scroll', pdfScrollAnchor)
}

function syncPdfFit(sizes, quiet = false) {
  if (sizes) {
    pdfPageCss = pdfPageCssSize(sizes, PDF_CSS_UNITS)
  }
  if (manualZoom.value != null) {
    return
  }
  const next = fitPdfPageZoom(stageRef.value, pdfPageCss, pdfCols.value, { min: ZOOM_MIN, max: 1 })
  if (next == null || next === pdfFitZoom.value) {
    return
  }
  pdfFitZoom.value = next
  if (quiet) {
    applyingFit = zoom.value
    nextTick(() => {
      applyingFit = null
    })
  }
}

function changeZoom(delta) {
  const stepped = Math.round((zoom.value + delta) / ZOOM_STEP) * ZOOM_STEP
  manualZoom.value = Math.min(ZOOM_MAX, Math.max(ZOOM_MIN, Math.round(stepped * 100) / 100))
}

function setPagesOverflow() {
  pagesPerView.value = kind.value === DOCUMENT_PREVIEW_KIND.DOCX ? DOCX_PAGES_FIT_WIDTH : 4
}

function onStageWheel(event) {
  if (kind.value !== DOCUMENT_PREVIEW_KIND.PDF) {
    return
  }
  handlePdfStageWheel(event, {
    zoomStep: ZOOM_STEP,
    changeZoom,
  })
}

function bindStage(el) {
  bindViewerStage(el, onStageWheel, stageObserver, onStageScroll)
}

function unbindStage(el) {
  unbindViewerStage(el, onStageWheel, stageObserver, onStageScroll)
}

function applyDocxFit() {
  const result = fitDocxToStage(
    docxHost.value,
    stageRef.value,
    docxNative,
    STAGE_PAD,
    pagesPerView.value,
    pageCount.value,
    props.compact,
  )
  docxNative = result.native
  docxFitStyle.value = result.style
}

function scheduleStageFit() {
  window.clearTimeout(resizeTimer)
  resizeTimer = window.setTimeout(() => {
    if (loading.value) {
      return
    }
    if (kind.value === DOCUMENT_PREVIEW_KIND.PDF) {
      syncPdfFit()
      return
    }
    if (kind.value === DOCUMENT_PREVIEW_KIND.DOCX) {
      applyDocxFit()
    }
  }, 200)
}

stageObserver = new ResizeObserver(scheduleStageFit)

async function downloadFile() {
  if (!props.src) {
    return
  }
  try {
    await downloadMedia(props.src, { filename: props.filename || undefined })
  } catch (error) {
    logError('DocumentViewer.downloadFile', error)
  }
}

function resetView() {
  initialPagePending = props.initialPage > 0
  renderToken += 1
  lastScrollTop = null
  lastScrollLeft = null
  pdfScrollAnchor = null
  pdfRenderer?.clear()
  pdfDoc = null
  page.value = 1
  pageCount.value = 1
  pdfFitZoom.value = 1
  pdfPageCss = null
  errorText.value = ''
  kind.value = detectDocumentPreviewKind(props.filename)
  canvasStyles.value = []
  docxNative = null
  docxFitStyle.value = {}
  sheets.value = []
  if (docxHost.value) {
    docxHost.value.replaceChildren()
  }
  searchHighlights.clear()
}

function sourcePage(page = props.initialPage) {
  const number = Math.trunc(page)
  if (number < 1 || !Number.isFinite(number)) return null
  const selector = kind.value === DOCUMENT_PREVIEW_KIND.PDF ? '.document-viewer__sheet' : 'section.docx'
  return stageRef.value?.querySelectorAll(selector)[Math.min(number, pageCount.value) - 1] || null
}

function revealSourcePage(element) {
  if (!element || !initialPagePending) return
  const stage = stageRef.value
  stage.scrollTop += element.getBoundingClientRect().top - stage.getBoundingClientRect().top - 12
  initialPagePending = false
}

function runSearch(index, scroll = true) {
  const selector = { [DOCUMENT_PREVIEW_KIND.PDF]: '.document-viewer__pdf', [DOCUMENT_PREVIEW_KIND.XLSX]: '.document-viewer-sheet__table' }[kind.value]
  const host = kind.value === DOCUMENT_PREVIEW_KIND.DOCX ? docxHost.value : (selector && stageRef.value?.querySelector(selector))
  const loose = Boolean(props.highlight) && searchQuery.value === props.highlight
  const target = loose ? sourcePage() : null
  const additional = loose || !searchQuery.value
    ? props.additionalHighlights.flatMap(({ text, page }) => collectSearchRanges(
      page ? (page <= pageCount.value ? sourcePage(page) : null) : host, text, true,
    ))
    : []
  const applied = applyDocumentSearch(target || host, searchQuery.value, index, {
    loose, pageExcerpt: Boolean(target), additional, highlights: searchHighlights,
  })
  searchTotal.value = applied.total
  searchIndex.value = applied.index
  const range = applied.ranges[applied.index]
  if (!scroll || !range) return
  if (!target) {
    scrollSearchRange(range)
    return
  }
  // Center the start of a long citation without scrolling back onto the preceding page.
  const stage = stageRef.value
  const box = stage.getBoundingClientRect()
  stage.scrollTop += Math.max(target.getBoundingClientRect().top - 12, range.getBoundingClientRect().top - box.height / 2) - box.top
}

function stepSearch(delta) {
  if (searchTotal.value) runSearch(searchIndex.value + delta)
}

async function renderPdfStrip() {
  const openedPdf = pdfDoc
  if (!openedPdf || kind.value !== DOCUMENT_PREVIEW_KIND.PDF) {
    return
  }
  const token = ++renderToken
  const { pdfPageViewport } = await import('@/js/utils/documentViewerPdf.js')
  const total = pageCount.value
  const rotation = pageRotation(orientation.value)
  const stage = await waitForBox(() => stageRef.value)
  if (!stage || token !== renderToken) {
    return
  }
  const loaded = []
  const sizes = []
  for (let number = 1; number <= total; number += 1) {
    const pdfPage = await openedPdf.getPage(number)
    if (token !== renderToken) {
      return
    }
    loaded.push(pdfPage)
    const view = pdfPageViewport(pdfPage, { scale: 1, rotation })
    sizes.push({ width: view.width, height: view.height })
  }
  await nextTick()
  if (!viewerCanvases(stageRef.value)[0]) {
    await nextTick()
  }
  if (!stageRef.value || token !== renderToken) {
    return
  }
  const position = props.trackPdfScroll ? pdfScrollAnchor ?? getPdfScrollPosition() : null
  const scrollRatio = stage.scrollHeight > 1 ? stage.scrollTop / stage.scrollHeight : 0
  syncPdfFit(sizes, true)
  const scale = zoom.value * PDF_CSS_UNITS
  pdfRenderer.cancelRenders({ scale, rotation })
  canvasStyles.value = sizes.map((size) => ({
    width: `${Math.floor(size.width * scale)}px`,
    height: `${Math.floor(size.height * scale)}px`,
  }))
  await nextTick()
  if (!stageRef.value || token !== renderToken) {
    return
  }
  if (position) {
    scrollToPdfPosition(position)
  } else if (scrollRatio > 0) {
    stageRef.value.scrollTop = scrollRatio * stageRef.value.scrollHeight
  }
  const target = sourcePage()
  const initialHighlight = props.highlight
  const revealExcerpt = initialPagePending
  revealSourcePage(target)
  const canvases = viewerCanvases(stageRef.value)
  const order = Array.from(loaded.keys())
  const first = target ? canvases.indexOf(target.querySelector('canvas')) : -1
  if (first > 0) order.unshift(...order.splice(first, 1))
  for (const index of order) {
    const canvas = canvases[index]
    if (!canvas || token !== renderToken) {
      return
    }
    try {
      const size = await pdfRenderer.renderPage(loaded[index], canvas, scale, {
        rotation,
        stillCurrent: () => token === renderToken,
      })
      if (!size || token !== renderToken) {
        return
      }
      const textHost = canvas.parentElement?.querySelector('.document-viewer__text')
      if (textHost) {
        await pdfRenderer.renderTextLayer(loaded[index], textHost, scale, {
          rotation,
          stillCurrent: () => token === renderToken,
        })
        if (index === first && token === renderToken && searchQuery.value === initialHighlight && props.highlight === initialHighlight) {
          runSearch(searchIndex.value, revealExcerpt)
        }
      }
    } catch (error) {
      logError('DocumentViewer.renderPdfStrip', error)
      if (token === renderToken && first < 0) runSearch(searchIndex.value)
      return
    }
  }
  if (token === renderToken) {
    runSearch(searchIndex.value, !position && (first < 0 || searchQuery.value !== props.highlight))
  }
}

async function renderDocx(buffer) {
  await nextTick()
  if (!docxHost.value) {
    return
  }
  await renderDocxDocument(buffer, docxHost.value)
  docxNative = null
  pageCount.value = countDocxPages(docxHost.value) || 1
  const stage = await waitForBox(() => stageRef.value)
  if (!stage) {
    return
  }
  applyDocxFit()
  await nextTick()
  revealSourcePage(sourcePage())
  runSearch(searchIndex.value)
}

async function loadDocument() {
  const token = ++loadToken
  resetView()
  if (!props.src) {
    errorText.value = t('components.documentViewer.empty')
    return
  }
  loading.value = true
  let docxBuffer = null
  try {
    const result = await fetchMediaBlob(props.src, { filename: props.filename })
    if (token !== loadToken) {
      return
    }
    kind.value = result.kind
    if (result.kind === DOCUMENT_PREVIEW_KIND.PDF) {
      const { createPdfPageRenderer, openPdfDocument } = await import('@/js/utils/documentViewerPdf.js')
      const openedPdf = await openPdfDocument(await result.blob.arrayBuffer())
      if (token !== loadToken) {
        await openedPdf.destroy()
        return
      }
      pdfRenderer ??= createPdfPageRenderer()
      pdfDoc = openedPdf
      pageCount.value = pdfDoc.numPages || 1
    } else if (result.kind === DOCUMENT_PREVIEW_KIND.DOCX) {
      docxBuffer = await result.blob.arrayBuffer()
    } else if (result.kind === DOCUMENT_PREVIEW_KIND.XLSX) {
      const read = await readWorkbookSheets(await result.blob.arrayBuffer())
      if (token === loadToken) sheets.value = read
    }
  } catch (error) {
    if (token !== loadToken) {
      return
    }
    logError('DocumentViewer.loadDocument', error)
    errorText.value = t('components.documentViewer.loadError')
  } finally {
    if (token === loadToken) {
      loading.value = false
    }
  }
  // Полотно и контейнер DOCX спрятаны за v-if="loading": рисовать после finally.
  if (token !== loadToken) {
    return
  }
  if (kind.value === DOCUMENT_PREVIEW_KIND.PDF && pdfDoc) {
    await renderPdfStrip()
  } else if (kind.value === DOCUMENT_PREVIEW_KIND.DOCX && docxBuffer) {
    await renderDocx(docxBuffer)
  }
}

watch([() => props.src, () => props.filename], () => {
  // При первом открытии другой просмотрщик уже мог задать общий масштаб.
  if (loadToken) manualZoom.value = null
  searchQuery.value = props.highlight || ''
  loadDocument()
}, { immediate: true })
watch([() => props.highlight, () => props.initialPage, () => props.additionalHighlights], () => {
  searchQuery.value = props.highlight || ''
  initialPagePending = props.initialPage > 0
  if (loading.value || errorText.value) return
  revealSourcePage(sourcePage())
  runSearch(0)
}, { flush: 'post' })
watch(searchQuery, () => {
  window.clearTimeout(searchTimer)
  searchTimer = window.setTimeout(() => runSearch(0), 200)
})
watch([zoom, orientation, pagesPerView], () => {
  if (loading.value || applyingFit === zoom.value) {
    return
  }
  if (kind.value === DOCUMENT_PREVIEW_KIND.PDF && pdfDoc) {
    renderPdfStrip()
  } else if (kind.value === DOCUMENT_PREVIEW_KIND.DOCX) {
    applyDocxFit()
  }
})

watch(stageRef, (el, prev) => {
  unbindStage(prev)
  bindStage(el)
})

onUnmounted(() => {
  loadToken += 1
  renderToken += 1
  searchHighlights.clear()
  pdfRenderer?.clear()
  pdfDoc = null
  window.clearTimeout(resizeTimer)
  window.clearTimeout(searchTimer)
  unbindStage(stageRef.value)
  if (stageObserver) {
    stageObserver.disconnect()
  }
})
</script>

<style scoped lang="scss" src="./DocumentViewer.scss"></style>
