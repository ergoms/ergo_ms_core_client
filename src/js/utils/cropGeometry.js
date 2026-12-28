export function resizeCrop(start, bounds, handle, dx, dy, { aspectRatio, minWidth, minHeight }) {
  // При перетаскивании фиксируем противоположный угол и ограничиваем обе оси через ширину.
  const west = handle.endsWith('w')
  const north = handle.startsWith('n')
  const anchorX = start.x + (west ? start.width : 0)
  const anchorY = start.y + (north ? start.height : 0)
  const availableWidth = west ? anchorX - bounds.x : bounds.x + bounds.width - anchorX
  const availableHeight = north ? anchorY - bounds.y : bounds.y + bounds.height - anchorY
  const minimum = Math.max(minWidth, minHeight * aspectRatio)
  const maximum = Math.min(availableWidth, availableHeight * aspectRatio)
  if (maximum < minimum) return null

  const delta = ((west ? -dx : dx) + (north ? -dy : dy)) / 2
  const width = Math.min(maximum, Math.max(minimum, start.width + delta))
  const height = width / aspectRatio
  return {
    x: west ? anchorX - width : anchorX,
    y: north ? anchorY - height : anchorY,
    width,
    height,
  }
}
