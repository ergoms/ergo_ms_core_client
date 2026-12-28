import assert from 'node:assert/strict'
import test from 'node:test'
import { buildFilterTooltip } from '../src/js/utils/filterTooltip.js'
import {
  filterOptionsView, isEmptySelection, nextOptionIndex, normalizeSelectOptions, toggleSelection, valuesAreEqual,
} from '../src/js/utils/selectOptions.js'

test('оба формата опций сохраняют ноль, false, исходный объект и текстовые подписи', () => {
  const item = { id: 0, name: 2026 }
  const options = normalizeSelectOptions([item, false, '0', null], 'id', 'name')
  assert.equal(options[0].raw, item)
  assert.deepEqual(options.map((row) => row.label), ['2026', 'false', '0', ''])
  assert.deepEqual(options.map((row) => row.value), [0, false, '0', null])
  assert.equal(new Set(options.map((row) => row.key)).size, 4)
  assert.equal(normalizeSelectOptions([{ value: 3, label: 'Три' }])[0].label, 'Три')
  assert.equal(isEmptySelection(false), false)
  assert.equal(isEmptySelection(0), false)
})

test('значения формы сравниваются с id API, объекты не сводятся к одной строке', () => {
  assert.ok(valuesAreEqual(null, ''))
  assert.ok(valuesAreEqual(0, '0'))
  assert.ok(!valuesAreEqual(false, ''))
  assert.ok(!valuesAreEqual({ id: 1 }, { id: 2 }))
  assert.ok(valuesAreEqual({ id: 2 }, { id: 2 }))
  assert.ok(!valuesAreEqual(['1,2'], ['1', '2']))
})

test('повторный выбор убирает один пункт без изменения входного массива', () => {
  const selected = Object.freeze(['1', 0])
  assert.deepEqual(toggleSelection(selected, 1), [0])
  assert.deepEqual(toggleSelection(selected, false), ['1', 0, false])
  assert.deepEqual(toggleSelection(null, 0), [0])
})

test('навигация с клавиатуры не выходит за пределы выборки', () => {
  assert.equal(nextOptionIndex('ArrowDown', -1, 0), null)
  assert.equal(nextOptionIndex('ArrowDown', -1, 12), 0)
  assert.equal(nextOptionIndex('ArrowUp', -1, 12), 11)
  assert.equal(nextOptionIndex('ArrowUp', 0, 12), 0)
  assert.equal(nextOptionIndex('ArrowDown', 11, 12), 11)
  assert.equal(nextOptionIndex('Home', 4, 12), 0)
  assert.equal(nextOptionIndex('End', 4, 12), 11)
  assert.equal(nextOptionIndex('Tab', 4, 12), null)
})

test('выбранные значения догрузки не теряются и не повторяются в подсказке', () => {
  const field = {
    key: 'id', type: 'select', multiple: true, incremental: true, valueKey: 'code', labelKey: 'name',
    options: [{ code: '2', name: 'Two' }, { code: 4, name: 'Four' }],
  }
  const selected = [0, false, 2, 4]
  const full = filterOptionsView(field, selected, '')
  assert.deepEqual(full.options.map((opt) => opt.value), [0, false, '2', 4])
  assert.equal(filterOptionsView(field, selected, 'query').options.length, 2)
  assert.equal(buildFilterTooltip([field], { id: selected }), '0, false, Two, Four')
  assert.equal(buildFilterTooltip([field], { id: [] }), '')
})

test('локальный поиск учитывает минимальную длину, searchLabel и лимит', () => {
  const field = {
    type: 'select', multiple: true, searchMinLength: 2, searchLimit: 1,
    searchHint: 'min', searchLimitHint: 'limit',
    options: [{ value: 2, label: 'Two', searchLabel: 'alias' }, { value: 3, label: 'Alias 2' }],
  }
  const short = filterOptionsView(field, [3], 'a')
  assert.equal(short.hint, 'min')
  assert.deepEqual(short.options.map((opt) => opt.value), [3])
  const match = filterOptionsView(field, [3], ' AL ')
  assert.equal(match.hint, 'limit')
  assert.deepEqual(match.options.map((opt) => opt.value), [2])
})
