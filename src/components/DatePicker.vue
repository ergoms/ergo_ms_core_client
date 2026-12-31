<script setup>
import { computed, ref } from 'vue'
import { parse } from 'date-fns/parse'
import { enUS } from 'date-fns/locale/en-US'
import { fr } from 'date-fns/locale/fr'
import { ru } from 'date-fns/locale/ru'
import PickerField from './PickerField.vue'
import { useAppI18n } from '@/i18n/useAppI18n.js'
import { advanceCaretToNextDateSection, applyDigitToDateInput, applyPastedDigitsToDateInput, formatDateDigits, normalizeDateInputMask, } from '@/js/utils/dateInputMask.js'
import { parseNamedDatePaste } from '@/js/utils/parseNamedDatePaste.js'
import { toISODate, toISODateTime } from '@/js/utils/timeUtils.js'

const DATE_CHARS_PATTERN = /[^\d.]/
const DATETIME_CHARS_PATTERN = /[^\d.:\s]/

const DATE_FNS_LOCALES = { ru, en: enUS, fr }
const YEAR_MIN = 1900
const YEAR_MAX = 2100

const props = defineProps({
  modelValue: {
    type: String,
    default: '',
  },
  minDate: {
    type: [String, Date],
    default: null,
  },
  maxDate: {
    type: [String, Date],
    default: null,
  },
  disabled: {
    type: Boolean,
    default: false,
  },
  placeholder: {
    type: String,
    default: '',
  },
  invalid: {
    type: Boolean,
    default: false,
  },
  id: {
    type: String,
    default: '',
  },
  enableTime: {
    type: Boolean,
    default: false,
  },
  timeFormat: {
    type: String,
    default: '24',
    validator: (value) => value === '12' || value === '24',
  },
  requireFullDate: Boolean,
  monthPicker: {
    type: Boolean,
    default: false,
  },
  inputFormat: {
    type: String,
    default: '',
  },
  editFormat: {
    type: String,
    default: '',
  },
})

const emit = defineEmits(['update:modelValue'])

const { t, getLocale } = useAppI18n()

const pickerLocale = computed(() => DATE_FNS_LOCALES[getLocale()] || ru)
const is12Hour = computed(() => props.enableTime && props.timeFormat === '12' && !props.monthPicker)
const isInputFocused = ref(false)

const defaultInputFormat = computed(() => {
  if (props.monthPicker) return 'LLLL yyyy'
  if (!props.enableTime) return 'dd.MM.yyyy'
  return is12Hour.value ? 'dd.MM.yyyy hh:mm aa' : 'dd.MM.yyyy HH:mm'
})

const activeInputFormat = computed(() => {
  if (isInputFocused.value && props.editFormat) return props.editFormat
  return props.inputFormat || defaultInputFormat.value
})

const isNumericInputFormat = computed(() => (
  !/[ML]{3,}/.test(activeInputFormat.value) && !activeInputFormat.value.includes('aa')
))

const useShortYearMask = computed(() => (
  activeInputFormat.value.includes('yy') && !activeInputFormat.value.includes('yyyy')
))

const useDigitMask = computed(() => (
  !props.monthPicker && !is12Hour.value && isNumericInputFormat.value
))

const textInputConfig = computed(() => {
  if (props.monthPicker) return false
  // При автоприменении неполный год иначе может вызвать запрос ещё до последней цифры.
  if (props.requireFullDate && activeInputFormat.value === 'dd.MM.yyyy') {
    return {
      format: (value) => {
        if (!/^\d{2}\.\d{2}\.\d{4}$/.test(value)) return null
        const day = parse(value, 'dd.MM.yyyy', new Date())
        return Number.isNaN(day.getTime()) ? null : day
      },
    }
  }
  if (!props.editFormat) return true
  return {
    format: props.editFormat,
    selectOnFocus: true,
  }
})

const resolvedPlaceholder = computed(() => {
  if (props.placeholder) return props.placeholder
  if (props.monthPicker) return t('components.datePicker.placeholderMonth')
  if (!props.enableTime) return t('components.datePicker.placeholder')
  return is12Hour.value
    ? t('components.datePicker.placeholderDateTime12')
    : t('components.datePicker.placeholderDateTime')
})

const pickerFormats = computed(() => ({
  input: activeInputFormat.value,
}))

const timeConfig = computed(() => ({
  enableTimePicker: props.enableTime && !props.monthPicker,
  enableSeconds: false,
  is24: !is12Hour.value,
}))

const pickerDate = computed(() => (
  props.monthPicker ? parseModelToMonth(props.modelValue) : parseModelToDate(props.modelValue)
))

function parseYearMonthKey(value) {
  if (typeof value !== 'string') return null
  const match = value.match(/^(\d{4})-(\d{2})$/)
  if (!match) return null
  const year = Number(match[1])
  const month = Number(match[2])
  if (!Number.isFinite(year) || month < 1 || month > 12) return null
  return { year, month }
}

function parseModelToMonth(value) {
  const parsed = parseYearMonthKey(value)
  if (!parsed) return null
  return { year: parsed.year, month: parsed.month - 1 }
}

function monthModelToKey(value) {
  if (!value || typeof value !== 'object') return ''
  const year = Number(value.year)
  const monthIndex = Number(value.month)
  if (!Number.isFinite(year) || !Number.isFinite(monthIndex)) return ''
  const month = monthIndex + 1
  if (month < 1 || month > 12) return ''
  return `${year}-${String(month).padStart(2, '0')}`
}

function parseModelToDate(value) {
  if (!value) return null
  if (props.enableTime) {
    const iso = toISODateTime(value)
    if (!iso) return null
    const date = new Date(iso)
    return Number.isNaN(date.getTime()) ? null : date
  }
  const iso = toISODate(value)
  if (!iso) return null
  const date = new Date(`${iso}T12:00:00`)
  return Number.isNaN(date.getTime()) ? null : date
}

function parseBoundDate(value, bound) {
  if (!value) return undefined
  if (value instanceof Date && !Number.isNaN(value.getTime())) return value
  const monthKey = parseYearMonthKey(value)
  if (monthKey) {
    const { year, month } = monthKey
    if (bound === 'max') return new Date(year, month, 0, 23, 59, 59)
    return new Date(year, month - 1, 1, 12, 0, 0)
  }
  return parseModelToDate(value) ?? undefined
}

const minDateParsed = computed(() => parseBoundDate(props.minDate, 'min'))
const maxDateParsed = computed(() => parseBoundDate(props.maxDate, 'max'))

const yearRange = computed(() => {
  const minY = minDateParsed.value?.getFullYear()
  const maxY = maxDateParsed.value?.getFullYear()
  return [minY ?? YEAR_MIN, maxY ?? YEAR_MAX]
})

function onPickerUpdate(value) {
  if (value == null) {
    emit('update:modelValue', '')
    return
  }
  if (props.monthPicker) {
    emit('update:modelValue', monthModelToKey(value))
    return
  }
  emit('update:modelValue', props.enableTime ? toISODateTime(value) : toISODate(value))
}

function isNumericDateInputValue(value) {
  return !/[^\d.:,\s]/.test(String(value ?? ''))
}

function onKeydown(event) {
  const input = event.target

  if (/^\d$/.test(event.key)) {
    event.preventDefault()
    if (!isNumericDateInputValue(input.value)) input.value = ''
    applyDigitToDateInput(input, event.key, props.enableTime, useShortYearMask.value)
    return
  }
  if (!isNumericDateInputValue(input.value)) return
  if (event.key === '.' || (props.enableTime && (event.key === ':' || event.key === ' '))) {
    event.preventDefault()
    advanceCaretToNextDateSection(input, props.enableTime, useShortYearMask.value)
    return
  }

  event.preventDefault()
}

function onInput(event) {
  if (!isNumericDateInputValue(event.target.value)) return
  const input = event.target
  if (normalizeDateInputMask(input, props.enableTime, useShortYearMask.value)) {
    input.dispatchEvent(new Event('input', { bubbles: true }))
  }
}

function applyNamedDatePaste(input, parsed) {
  const year = String(parsed.year)
  const yearDigits = useShortYearMask.value ? year.slice(-2) : year
  let digits = `${String(parsed.day).padStart(2, '0')}${String(parsed.month).padStart(2, '0')}${yearDigits}`
  const includeTime = props.enableTime && parsed.hours != null && parsed.minutes != null
  if (includeTime) {
    digits += `${String(parsed.hours).padStart(2, '0')}${String(parsed.minutes).padStart(2, '0')}`
  }
  const formatted = formatDateDigits(digits, includeTime, useShortYearMask.value)
  input.value = formatted
  input.setSelectionRange(formatted.length, formatted.length)
  input.dispatchEvent(new Event('input', { bubbles: true }))
}

function onPaste(event) {
  const pasted = event.clipboardData?.getData('text') ?? ''
  const named = parseNamedDatePaste(pasted)
  if (named?.day) {
    event.preventDefault()
    applyNamedDatePaste(event.target, named)
    return
  }
  if (named?.recognized) {
    event.preventDefault()
    return
  }

  const invalidChars = props.enableTime ? DATETIME_CHARS_PATTERN : DATE_CHARS_PATTERN
  if (!invalidChars.test(pasted)) return

  event.preventDefault()
  applyPastedDigitsToDateInput(event.target, pasted, props.enableTime, useShortYearMask.value)
}

const pickerOptions = computed(() => ({
  modelValue: pickerDate.value, textInput: textInputConfig.value,
  monthPicker: props.monthPicker, yearRange: yearRange.value, sixWeeks: true,
  minDate: minDateParsed.value, maxDate: maxDateParsed.value,
  preventMinMaxNavigation: Boolean(minDateParsed.value || maxDateParsed.value),
  locale: pickerLocale.value, formats: pickerFormats.value, timeConfig: timeConfig.value,
}))
</script>

<template>
  <PickerField
    :id="id" :disabled="disabled" :invalid="invalid" :placeholder="resolvedPlaceholder"
    :clear-label="t('components.datePicker.clear')" :picker-options="pickerOptions"
    :input-mode="useDigitMask ? 'numeric' : 'text'" @focus-change="isInputFocused = $event"
    @select="onPickerUpdate" @mask-key="onKeydown" @mask-paste="onPaste" @mask-input="onInput"
  />
</template>
