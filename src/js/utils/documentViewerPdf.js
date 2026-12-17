/**
 * Ленивая загрузка pdf.js. Worker только из бандла, не с CDN.
 *
 * Сборка federated remote инлайнит ``?url`` как ``data:`` (у lib нет public path).
 * pdf.js тогда делает ``import(data:…)`` — CSP ``script-src`` без ``data:`` это режет
 * и падает в fake worker. ``blob:`` для worker-src разрешён, origin у blob тот же.
 *
 * JBIG2 и JPEG2000 pdf.js берёт из wasm. ``?url`` даёт хеш в имени файла,
 * а библиотека дописывает к каталогу фиксированные имена, поэтому каталог — /pdfjs/wasm/.
 * Воркер живёт на blob:, и import('/pdfjs/...') оттуда не резолвится: запасной
 * JS-декодер нужен абсолютным URL того же origin.
 */

function pdfjsWasmBaseUrl() {
  const relative = `${import.meta.env.BASE_URL}pdfjs/wasm/`
  if (typeof window === 'undefined' || !window.location?.href) {
    return relative
  }
  return new URL(relative, window.location.href).href
}

let pdfjsLib = null
let workerBlobSrc = ''

function workerDataUrlToBlobSrc(dataUrl) {
  const comma = dataUrl.indexOf(',')
  if (comma < 0) {
    return dataUrl
  }
  const meta = dataUrl.slice(5, comma)
  const payload = dataUrl.slice(comma + 1)
  const isBase64 = /;base64/i.test(meta)
  const bytes = isBase64
    ? Uint8Array.from(atob(payload), (char) => char.charCodeAt(0))
    : new TextEncoder().encode(decodeURIComponent(payload))
  return URL.createObjectURL(new Blob([bytes], { type: 'text/javascript' }))
}

function resolvePdfWorkerSrc(raw) {
  const src = typeof raw === 'string' ? raw : ''
  if (!src) {
    return src
  }
  if (src.startsWith('data:')) {
    if (!workerBlobSrc) {
      workerBlobSrc = workerDataUrlToBlobSrc(src)
    }
    return workerBlobSrc
  }
  if (src.startsWith('/') || src.startsWith('blob:') || /^https?:/i.test(src)) {
    return src
  }
  try {
    return new URL(src, import.meta.url).href
  } catch {
    return src
  }
}

export async function loadPdfjs() {
  if (pdfjsLib) {
    return pdfjsLib
  }
  const [lib, workerUrl] = await Promise.all([
    import('pdfjs-dist'),
    import('pdfjs-dist/build/pdf.worker.min.mjs?url'),
  ])
  lib.GlobalWorkerOptions.workerSrc = resolvePdfWorkerSrc(workerUrl.default)
  pdfjsLib = lib
  return lib
}

export async function openPdfDocument(data) {
  const pdfjs = await loadPdfjs()
  const bytes = data instanceof Uint8Array ? data : new Uint8Array(data)
  return pdfjs.getDocument({ data: bytes, wasmUrl: pdfjsWasmBaseUrl() }).promise
}

export function pdfPageViewport(page, { scale = 1, rotation = 0 } = {}) {
  const extra = ((Number(rotation) % 360) + 360) % 360
  const total = ((Number(page.rotate) || 0) + extra) % 360
  return page.getViewport({ scale, rotation: total })
}

const PAGE_CACHE_LIMIT = 6

export function createPdfPageRenderer() {
  // Номер страницы и масштаб уникальны только внутри одного открытого документа.
  const state = {
    pageCache: new Map(),
    inflightBitmaps: new Map(),
    activeRenderTasks: new Set(),
    activeTextLayers: new Set(),
    cacheEpoch: 0,
  }
  return {
    renderPage: (page, canvas, scale, options) => renderPdfPage(state, page, canvas, scale, options),
    renderTextLayer: (page, container, scale, options) => renderPdfTextLayer(state, page, container, scale, options),
    cancelRenders: (options) => cancelPdfPageRenders(state.activeRenderTasks, options),
    clear: () => clearPdfPageCache(state),
  }
}

function isCancelledRender(error) {
  const name = error?.name || ''
  return name === 'RenderingCancelledException' || name === 'AbortException'
}

function pixelRatio() {
  return typeof window !== 'undefined' ? window.devicePixelRatio || 1 : 1
}

function normalizedRotation(rotation = 0) {
  return ((Number(rotation) % 360) + 360) % 360
}

function bitmapKey(pageNumber, scale, rotation, ratio) {
  return `${pageNumber}:${scale}:${rotation}:${ratio}`
}

function rememberBitmap(pageCache, key, entry) {
  if (pageCache.has(key)) {
    pageCache.delete(key)
  }
  pageCache.set(key, entry)
  while (pageCache.size > PAGE_CACHE_LIMIT) {
    const oldest = pageCache.keys().next().value
    pageCache.delete(oldest)
  }
}

function paintCached(canvas, entry) {
  const context = canvas.getContext('2d', { alpha: false })
  if (canvas.width !== entry.pixelWidth || canvas.height !== entry.pixelHeight) {
    canvas.width = entry.pixelWidth
    canvas.height = entry.pixelHeight
  }
  context.setTransform(1, 0, 0, 1, 0, 0)
  context.drawImage(entry.canvas, 0, 0)
}

async function renderOffscreen(activeRenderTasks, page, scale, rotation, ratio) {
  const viewport = pdfPageViewport(page, { scale, rotation })
  const displayWidth = Math.floor(viewport.width)
  const displayHeight = Math.floor(viewport.height)
  const offscreen = document.createElement('canvas')
  const context = offscreen.getContext('2d', { alpha: false })
  offscreen.width = Math.floor(displayWidth * ratio)
  offscreen.height = Math.floor(displayHeight * ratio)
  context.setTransform(ratio, 0, 0, ratio, 0, 0)
  context.fillStyle = '#ffffff'
  context.fillRect(0, 0, displayWidth, displayHeight)
  const task = page.render({
    canvasContext: context,
    viewport,
    intent: 'display',
  })
  const record = { task, scale, rotation }
  activeRenderTasks.add(record)
  try {
    await task.promise
  } finally {
    activeRenderTasks.delete(record)
  }
  return {
    canvas: offscreen,
    pixelWidth: offscreen.width,
    pixelHeight: offscreen.height,
    displayWidth,
    displayHeight,
  }
}

function ensurePageBitmap(state, page, scale, rotation, ratio) {
  const { pageCache, inflightBitmaps, activeRenderTasks } = state
  const key = bitmapKey(page.pageNumber, scale, rotation, ratio)
  const cached = pageCache.get(key)
  if (cached) {
    rememberBitmap(pageCache, key, cached)
    return Promise.resolve(cached)
  }
  const pending = inflightBitmaps.get(key)
  if (pending) {
    return pending
  }
  const epoch = state.cacheEpoch
  const job = renderOffscreen(activeRenderTasks, page, scale, rotation, ratio).then((entry) => {
    if (epoch === state.cacheEpoch) {
      rememberBitmap(pageCache, key, entry)
    }
    return entry
  }).finally(() => {
    if (inflightBitmaps.get(key) === job) {
      inflightBitmaps.delete(key)
    }
  })
  inflightBitmaps.set(key, job)
  return job
}

function cancelPdfPageRenders(activeRenderTasks, options = {}) {
  const keepScale = Object.prototype.hasOwnProperty.call(options, 'scale')
  for (const record of activeRenderTasks) {
    if (keepScale && record.scale === options.scale && record.rotation === normalizedRotation(options.rotation)) {
      continue
    }
    try {
      record.task.cancel()
    } catch {
      // pdf.js сам бросает RenderingCancelledException на ожидающий promise.
    }
  }
}

function releasePdfTextMeasureCanvas() {
  const cleanup = pdfjsLib?.TextLayer?.cleanup
  if (!cleanup) {
    return
  }
  try {
    cleanup.call(pdfjsLib.TextLayer)
  } catch {
    // слой ещё рисуется: cleanup сам выходит, пока есть незавершённые слои
  }
}

function cancelActiveTextLayers(activeTextLayers) {
  for (const layer of [...activeTextLayers]) {
    try {
      layer.cancel()
    } catch {
      // слой уже завершён или отменён
    }
  }
}

function clearPdfPageCache(state) {
  state.cacheEpoch += 1
  cancelPdfPageRenders(state.activeRenderTasks)
  state.pageCache.clear()
  state.inflightBitmaps.clear()
  cancelActiveTextLayers(state.activeTextLayers)
  // cancel снимает слой с учёта в микрозадаче promise, раньше этого cleanup.
  queueMicrotask(releasePdfTextMeasureCanvas)
}

const textLayerTasks = new WeakMap()
const textGeneration = new WeakMap()

function bumpTextGeneration(container) {
  const next = (textGeneration.get(container) || 0) + 1
  textGeneration.set(container, next)
  return next
}

/**
 * Прозрачный текст поверх холста: тот же масштаб и поворот, что у листа.
 * Ширину задаёт CSS-переменная pdf.js от масштаба листа, не от пикселей холста,
 * иначе поиск браузера попадает мимо глифов.
 */
async function renderPdfTextLayer({ activeTextLayers }, page, container, scale, options = {}) {
  if (!container) {
    return null
  }
  const previous = textLayerTasks.get(container)
  if (previous) {
    try {
      previous.cancel()
    } catch {
      // слой уже завершён или отменён
    }
  }
  const generation = bumpTextGeneration(container)
  container.replaceChildren()
  const pdfjs = await loadPdfjs()
  if (textGeneration.get(container) !== generation) {
    return null
  }
  if (options.stillCurrent && !options.stillCurrent()) {
    return null
  }
  const rotation = normalizedRotation(options.rotation)
  const viewport = pdfPageViewport(page, { scale, rotation })
  const textContent = await page.getTextContent()
  if (textGeneration.get(container) !== generation || (options.stillCurrent && !options.stillCurrent())) {
    return null
  }
  container.style.setProperty('--scale-factor', String(viewport.scale))
  const layer = new pdfjs.TextLayer({
    textContentSource: textContent,
    container,
    viewport,
  })
  textLayerTasks.set(container, layer)
  activeTextLayers.add(layer)
  try {
    await layer.render()
  } catch (error) {
    if (isCancelledRender(error)) {
      return null
    }
    throw error
  } finally {
    activeTextLayers.delete(layer)
    // Библиотека снимает слой с учёта в finally своего promise, раньше этого продолжения.
    queueMicrotask(releasePdfTextMeasureCanvas)
  }
  if (textGeneration.get(container) !== generation) {
    return null
  }
  await new Promise((resolve) => {
    requestAnimationFrame(resolve)
  })
  return layer
}

async function renderPdfPage(state, page, canvas, scale, options = {}) {
  const ratio = pixelRatio()
  const rotation = normalizedRotation(options.rotation)
  try {
    const entry = await ensurePageBitmap(state, page, scale, rotation, ratio)
    if (options.stillCurrent && !options.stillCurrent()) {
      return null
    }
    paintCached(canvas, entry)
    return { width: entry.displayWidth, height: entry.displayHeight }
  } catch (error) {
    if (isCancelledRender(error)) {
      return null
    }
    throw error
  }
}
