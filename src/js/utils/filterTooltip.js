import { fieldOptions, isEmptySelection, selectionLabel } from './selectOptions.js'

function resolveFilterDisplayValue(field, rawValue) {
  if (isEmptySelection(rawValue)) return ''
  if (field.type !== 'select') return String(rawValue)
  return selectionLabel(fieldOptions(field), rawValue, field.multiple)
}

export function buildFilterTooltip(fields, filters) {
  const parts = []
  for (const field of fields) {
    if (field.type === 'heading') continue
    const display = resolveFilterDisplayValue(field, filters[field.key])
    if (display) parts.push(display)
  }
  return parts.join(', ')
}
