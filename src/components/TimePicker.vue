<script setup>
import { computed } from 'vue'
import PickerField from './PickerField.vue'
import { useAppI18n } from '@/i18n/useAppI18n.js'

const TIME_PATTERN = /^(\d{1,2}):(\d{2})/
const MAX_TIME_DIGITS = 4

const timeConfig = {
  enableTimePicker: true,
  enableSeconds: false,
  is24: true,
}

const pickerFormats = {
  input: 'HH:mm',
}

const props = defineProps({
  modelValue: {
    type: String,
    default: '',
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
  textInput: {
    type: Boolean,
    default: true,
  },
})

const emit = defineEmits(['update:modelValue'])

const { t } = useAppI18n()

const resolvedPlaceholder = computed(() => props.placeholder || t('components.timePicker.placeholder'))

const textInputConfig = computed(() => {
  if (!props.textInput) return false
  return {
    format: 'HH:mm',
    applyOnBlur: true,
    enterSubmit: true,
    tabSubmit: true,
  }
})

const pickerTime = computed(() => parseClock(props.modelValue))

function parseClock(value) {
  const match = String(value || '').trim().match(TIME_PATTERN)
  if (!match) return null
  const hours = Number(match[1])
  const minutes = Number(match[2])
  if (hours > 23 || minutes > 59) return null
  return { hours, minutes }
}

function formatClock(value) {
  if (!value || value.hours == null || value.minutes == null) return ''
  const hours = Number(value.hours)
  const minutes = Number(value.minutes)
  if (!Number.isFinite(hours) || !Number.isFinite(minutes)) return ''
  if (hours > 23 || minutes > 59) return ''
  return `${String(hours).padStart(2, '0')}:${String(minutes).padStart(2, '0')}`
}

function onPickerUpdate(value) {
  emit('update:modelValue', formatClock(value))
}

function timeDigits(value) {
  return String(value ?? '').replace(/\D/g, '').slice(0, MAX_TIME_DIGITS)
}

function formatTimeDigits(digits) {
  if (digits.length <= 2) return digits
  return `${digits.slice(0, 2)}:${digits.slice(2)}`
}

function digitIndexFromCaret(caret, value) {
  return timeDigits(String(value ?? '').slice(0, caret)).length
}

function caretForDigitIndex(index) {
  if (index <= 2) return index
  return Math.min(index + 1, 5)
}

function writeTimeDigits(input, digits, caretDigitIndex) {
  const next = timeDigits(digits)
  input.value = formatTimeDigits(next)
  const caret = caretForDigitIndex(Math.min(caretDigitIndex, next.length))
  input.setSelectionRange(caret, caret)
  input.dispatchEvent(new Event('input', { bubbles: true }))
}

function insertDigits(input, added) {
  const digits = timeDigits(input.value)
  const start = digitIndexFromCaret(input.selectionStart ?? input.value.length, input.value)
  const end = digitIndexFromCaret(input.selectionEnd ?? input.value.length, input.value)
  writeTimeDigits(input, digits.slice(0, start) + added + digits.slice(end), start + added.length)
}

function onKeydown(event) {
  const input = event.target
  event.preventDefault()
  if (/^\d$/.test(event.key)) {
    insertDigits(input, event.key)
  } else if (event.key === ':' && timeDigits(input.value).length >= 2) {
    input.setSelectionRange(3, 3)
  }
}

function onPaste(event) {
  event.preventDefault()
  insertDigits(event.target, timeDigits(event.clipboardData?.getData('text')))
}

function onInput(event) {
  const input = event.target
  const formatted = formatTimeDigits(timeDigits(input.value))
  if (input.value === formatted) return
  const caret = digitIndexFromCaret(input.selectionStart ?? input.value.length, input.value)
  writeTimeDigits(input, input.value, caret)
}

const pickerOptions = computed(() => ({
  modelValue: pickerTime.value, textInput: textInputConfig.value, formats: pickerFormats, timeConfig,
}))
</script>

<template>
  <PickerField
    :id="id" :disabled="disabled" :invalid="invalid" :placeholder="resolvedPlaceholder"
    :clear-label="t('components.timePicker.clear')" :picker-options="pickerOptions"
    time-only :input-mode="textInput ? 'numeric' : 'none'"
    @select="onPickerUpdate" @mask-key="onKeydown" @mask-paste="onPaste" @mask-input="onInput"
  />
</template>
