import assert from 'node:assert/strict'
import test from 'node:test'
import { resizeCrop } from '../src/js/utils/cropGeometry.js'

const bounds = { x: 10, y: 30, width: 240, height: 110 }
const start = { x: 60, y: 60, width: 120, height: 60 }
const options = { aspectRatio: 2, minWidth: 60, minHeight: 20 }

test('у всех четырёх ручек обрезки неподвижен противоположный угол', () => {
  for (const [handle, dx, dy, x, y] of [
    ['nw', -30, -10, 40, 50], ['ne', 30, -10, 60, 50],
    ['sw', -30, 10, 40, 60], ['se', 30, 10, 60, 60],
  ]) {
    assert.deepEqual(resizeCrop(start, bounds, handle, dx, dy, options), { x, y, width: 140, height: 70 })
  }
})

test('границы изображения и минимальный размер ограничивают рамку с сохранением пропорции', () => {
  assert.deepEqual(resizeCrop(start, bounds, 'nw', -500, -500, options),
    { x: 10, y: 35, width: 170, height: 85 })
  assert.deepEqual(resizeCrop(start, bounds, 'se', 500, 500, options),
    { x: 60, y: 60, width: 160, height: 80 })
  assert.deepEqual(resizeCrop(start, bounds, 'ne', -200, 200, options),
    { x: 60, y: 90, width: 60, height: 30 })
  assert.deepEqual(resizeCrop(start, bounds, 'sw', 200, -200, { ...options, minHeight: 40 }),
    { x: 100, y: 60, width: 80, height: 40 })
  assert.equal(resizeCrop(start, bounds, 'se', 30, 10, { ...options, minHeight: 90 }), null)
})
