export function isEmptySelection(value) {
  return value == null || value === ''
}

export function toOptionKey(value) {
  if (value == null) return 'null'
  const type = typeof value
  const key = type === 'object' ? JSON.stringify(value) : String(value)
  return type + ':' + key
}

export function normalizeSelectOptions(options, valueKey = 'value', labelKey = 'label') {
  return (options || []).map((raw) => {
    const isObject = raw != null && typeof raw === 'object'
    const value = isObject ? raw[valueKey] : raw
    const label = String((isObject ? raw[labelKey] : raw) ?? value ?? '')
    return { key: toOptionKey(value), value, label, raw }
  })
}

// В формах один id приходит числом из API и строкой из URL. Ключ Vue при этом сохраняет тип.
function selectionKey(value) {
  if (isEmptySelection(value)) return null
  return typeof value === 'object' ? toOptionKey(value) : 'id:' + String(value)
}

export function valuesAreEqual(a, b) {
  if (a === b) return true
  try { return selectionKey(a) === selectionKey(b) } catch { return false }
}

export function toggleSelection(current, value) {
  const values = Array.isArray(current) ? [...current] : []
  const index = values.findIndex((item) => valuesAreEqual(item, value))
  if (index >= 0) values.splice(index, 1)
  else values.push(value)
  return values
}

export function nextOptionIndex(key, current, count) {
  if (!count) return null
  switch (key) {
    case 'Home': return 0
    case 'End': return count - 1
    case 'ArrowDown': return Math.min(current + 1, count - 1)
    case 'ArrowUp': return current < 0 ? count - 1 : Math.max(current - 1, 0)
    default: return null
  }
}

export function fieldOptions(field) {
  return normalizeSelectOptions(field.options, field.valueKey || 'value', field.labelKey || 'label')
}

export function selectionLabel(options, value, multiple) {
  if (!multiple || !Array.isArray(value)) {
    return options.find((opt) => valuesAreEqual(opt.value, value))?.label || String(value)
  }
  const labels = new Map(options.map((opt) => [selectionKey(opt.value), opt.label]))
  return value.map((item) => labels.get(selectionKey(item)) || String(item)).join(', ')
}

export function filterOptionsView(field, current, search) {
  if (field?.type !== 'select') return { options: [], hint: '' }
  const options = fieldOptions(field)
  const query = search.trim().toLowerCase()
  const selected = field.multiple && Array.isArray(current) ? current : []
  if (field.incremental) {
    // Сервер уже отфильтровал страницу. При пустом запросе оставляем выбранные пункты доступными.
    if (query || !selected.length) return { options, hint: '' }
    const present = new Set(options.map((opt) => selectionKey(opt.value)))
    const pinned = selected
      .filter((value) => !isEmptySelection(value) && !present.has(selectionKey(value)))
      .map((value) => ({ key: toOptionKey(value), value, label: String(value), raw: value }))
    return { options: [...pinned, ...options], hint: '' }
  }
  if (query.length < Number(field.searchMinLength)) {
    const visible = options.filter((opt) => selected.some((item) => valuesAreEqual(item, opt.value)))
    return { options: visible, hint: field.searchHint || '' }
  }
  const matched = query ? options.filter((opt) =>
    String(opt.raw?.searchLabel || opt.label).toLowerCase().includes(query),
  ) : options
  const limit = Number(field.searchLimit)
  if (limit > 0 && matched.length > limit) {
    return { options: matched.slice(0, limit), hint: field.searchLimitHint || '' }
  }
  return { options: matched, hint: '' }
}
