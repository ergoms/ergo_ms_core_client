import { layoutColumns } from '@/js/utils/documentViewerLayout.js'

const PDF_ROW_INSET = 12

export function viewerCanvases(stage) {
  if (!stage) {
    return []
  }
  return [...stage.querySelectorAll('canvas.document-viewer__canvas')]
}

function canvasScrollTop(canvas, stage) {
  return stage.scrollTop + canvas.getBoundingClientRect().top - stage.getBoundingClientRect().top
}

export function revealPdfPage(stage, next, perView, pageCount, behavior = 'smooth') {
  const cols = layoutColumns(perView)
  const raw = Math.min(Math.max(1, Number(next) || 1), pageCount || 1)
  const rowStart = Math.floor((raw - 1) / cols) * cols + 1
  const canvas = viewerCanvases(stage)[rowStart - 1]
  if (canvas && stage) {
    stage.scrollTo({ top: Math.max(0, canvasScrollTop(canvas, stage) - PDF_ROW_INSET), behavior })
  }
  return rowStart
}

export function pdfPageFromScroll(stage, pageCount, perView) {
  const cols = layoutColumns(perView)
  const canvases = viewerCanvases(stage)
  let current = 1
  for (let index = 0; index < pageCount; index += 1) {
    const canvas = canvases[index]
    if (!canvas) {
      continue
    }
    if (canvasScrollTop(canvas, stage) <= stage.scrollTop + 24) {
      current = index + 1
    }
  }
  return Math.floor((current - 1) / cols) * cols + 1
}

function pdfRowBounds(stage, canvases, row, cols) {
  const top = Math.max(0, canvasScrollTop(canvases[row], stage) - PDF_ROW_INSET)
  const next = canvases[row + cols]
  const end = next ? canvasScrollTop(next, stage) - PDF_ROW_INSET : stage.scrollHeight - stage.clientHeight
  return { top, length: Math.max(0, end - top) }
}

export function pdfHorizontalOffset(stage) {
  const width = stage.scrollWidth - stage.clientWidth
  return width > 0 ? Math.min(1, Math.max(0, stage.scrollLeft / width)) : 0
}

export function readPdfScrollPosition(stage, page, perView) {
  const canvases = viewerCanvases(stage)
  if (!canvases[page - 1]) return null
  const { top, length } = pdfRowBounds(stage, canvases, page - 1, layoutColumns(perView))
  const offset = length ? Math.min(1, Math.max(0, (stage.scrollTop - top) / length)) : 0
  return { page, offset, horizontal: pdfHorizontalOffset(stage) }
}

export function pdfScrollTop(stage, { page, offset }, perView) {
  const canvases = viewerCanvases(stage)
  if (!canvases.length) return null
  const maxTop = Math.max(0, stage.scrollHeight - stage.clientHeight)
  if (page > canvases.length) return maxTop
  const cols = layoutColumns(perView)
  const row = Math.floor((page - 1) / cols) * cols
  const { top, length } = pdfRowBounds(stage, canvases, row, cols)
  return Math.min(maxTop, top + length * offset)
}

export function handlePdfStageWheel(event, ctx) {
  if (!event.ctrlKey) {
    return
  }
  event.preventDefault()
  ctx.changeZoom(event.deltaY > 0 ? -ctx.zoomStep : ctx.zoomStep)
}

export function bindViewerStage(el, onWheel, observer, onScroll) {
  if (!el) {
    return
  }
  el.addEventListener('wheel', onWheel, { passive: false })
  if (onScroll) {
    el.addEventListener('scroll', onScroll, { passive: true })
  }
  observer?.observe(el)
}

export function unbindViewerStage(el, onWheel, observer, onScroll) {
  if (!el) {
    return
  }
  el.removeEventListener('wheel', onWheel)
  if (onScroll) {
    el.removeEventListener('scroll', onScroll)
  }
  observer?.unobserve(el)
}
