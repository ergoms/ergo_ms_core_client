<template>
  <div ref="rootEl" class="filter-menu">
    <label v-if="label" class="form-label mb-1" :for="triggerId">{{ label }}</label>
    <button :id="triggerId" type="button" class="btn w-100 d-flex align-items-center justify-content-between filter-menu__trigger" :class="{ 'filter-menu__trigger--open': isMainOpen }" :disabled="disabled" :aria-label="label || triggerText" :aria-expanded="isMainOpen" :aria-controls="panelId" @click="onTriggerClick" @keydown.down.prevent="openFirstRow">
      <span class="filter-menu__trigger-label">{{ triggerText }}</span>
      <ChevronDown class="filter-menu__trigger-chevron" :class="{ 'filter-menu__trigger-chevron--open': isMainOpen }" aria-hidden="true" />
    </button>

    <Teleport to="body">
      <div v-if="isMainOpen" :id="panelId" ref="mainPanelEl" class="filter-menu__panel dropdown-menu show fixed-menu" role="group" :aria-labelledby="triggerId" v-csp-style="mainPanelStyle" data-filter-menu-panel @mousedown.stop>
        <ul class="filter-menu__list">
          <template v-for="field in fields" :key="fieldKey(field)">
            <li v-if="field.type === 'heading'" class="filter-menu__heading">
              {{ field.label }}
            </li>
            <li v-else-if="isInteractiveField(field)">
              <button type="button" class="filter-menu__row" :class="{ 'filter-menu__row--active': activeFlyoutKey === field.key }" :data-field-key="field.key" :aria-expanded="activeFlyoutKey === field.key"
                @pointerenter="onRowEnter(field.key, $event.currentTarget, $event)" @pointerleave="onRowLeave"
                @keydown.right.prevent="onRowClick(field, $event)" @click.stop="onRowClick(field, $event)">
                <HoverTooltip class="filter-menu__tooltip" :text="field.label" only-when-truncated>
                  <span class="filter-menu__row-label">{{ field.label }}</span>
                </HoverTooltip>
                <span class="filter-menu__row-value text-muted" :class="{ 'filter-menu__row-value-with-avatar': field.showOptionAvatars }">
                  <UserAvatar v-if="field.showOptionAvatars && getOptionAvatarProps(getSelectedOption(field))" v-bind="getOptionAvatarProps(getSelectedOption(field))" :size="18"/>
                  <HoverTooltip class="filter-menu__tooltip" :text="displayValues.get(field)" only-when-truncated>
                    <span class="filter-menu__row-value-text">{{ displayValues.get(field) }}</span>
                  </HoverTooltip>
                </span>
                <ChevronRight class="filter-menu__row-chevron" :size="16" />
              </button>
            </li>
          </template>
        </ul>

        <div class="filter-menu__footer">
          <button type="button" class="btn btn-sm btn-outline-secondary w-100" :disabled="!hasActiveValues" @click="handleReset">
            {{ t('components.filterMenu.reset') }}
          </button>
        </div>
      </div>

      <div v-if="isMainOpen && activeFlyoutKey && activeField" ref="flyoutPanelEl" class="filter-menu__flyout dropdown-menu show fixed-menu" v-csp-style="flyoutPanelStyle" data-filter-menu-flyout @mousedown.stop @pointerenter="onFlyoutEnter" @pointerleave="onFlyoutLeave">
        <template v-if="activeField.type === 'select'">
          <SearchInput v-if="activeField.searchable" ref="flyoutSearchEl" v-model="flyoutSearchQuery" layout="fill" class="filter-menu__search" @keydown="onOptionKeydown"/>
          <p v-if="flyoutSearchHint" class="filter-menu__search-hint">{{ flyoutSearchHint }}</p>
          <ul ref="flyoutListEl" class="dropdown-menu-list" :aria-label="activeField.label" @scroll="requestMoreIfNearEnd">
            <li v-if="!activeField.multiple && activeField.includeAllOption !== false && !flyoutSearchActive">
              <button type="button" class="dropdown-item" :class="{ active: isEmptyValue(activeField) }" :aria-pressed="isEmptyValue(activeField)"
                @keydown="onOptionKeydown" @click="chooseSelectValue(activeField, null)">
                {{ activeField.allLabel || t('components.selectBox.all') }}
              </button>
            </li>
            <li v-for="opt in filteredFlyoutOptions" :key="opt.key">
              <button type="button" class="dropdown-item" :aria-pressed="isSelectValueActive(activeField, opt.value)"
                :class="{ active: isSelectValueActive(activeField, opt.value), 'filter-menu__option--multiple': activeField.multiple, 'filter-menu__option-with-avatar': activeField.showOptionAvatars && getOptionAvatarProps(opt) }"
                @keydown="onOptionKeydown" @click="chooseSelectValue(activeField, opt.value)">
                <SelectOptionMark v-if="activeField.multiple && activeField.showCheckboxesWhenMultiple !== false" class="filter-menu__option-checkbox" :checked="isSelectValueActive(activeField, opt.value)"/>
                <UserAvatar v-if="activeField.showOptionAvatars && getOptionAvatarProps(opt)" v-bind="getOptionAvatarProps(opt)" :size="24"/>
                <HoverTooltip class="filter-menu__tooltip" :text="opt.label" only-when-truncated>
                  <span class="filter-menu__option-label">{{ opt.label }}</span>
                </HoverTooltip>
              </button>
            </li>
          </ul>
        </template>

        <template v-else-if="activeField.type === 'date'">
          <div class="filter-menu__date-body">
            <label :for="dateInputId" class="form-label mb-1">
              {{ activeField.label }}
            </label>
            <DatePicker :id="dateInputId" :model-value="getFieldRawValue(activeField.key)" @update:model-value="onDateChange(activeField, $event)" @focusin="pinActiveFlyout"/>
          </div>
        </template>
      </div>
    </Teleport>
  </div>
</template>

<script setup>
import { computed, defineAsyncComponent, ref, watch, nextTick, onBeforeUnmount, useId } from 'vue'
import { ChevronDown, ChevronRight } from '@lucide/vue'
import HoverTooltip from '@/components/HoverTooltip.vue'
import SearchInput from '@/components/SearchInput.vue'
import SelectOptionMark from '@/components/SelectOptionMark.vue'
import { fieldOptions, filterOptionsView, isEmptySelection, nextOptionIndex, selectionLabel, toggleSelection, valuesAreEqual } from '@/js/utils/selectOptions.js'
import { useFilterMenuFlyout } from '@/composables/useFilterMenuFlyout.js'
import { useAppI18n } from '@/i18n/useAppI18n.js'

const UserAvatar = defineAsyncComponent(() => import('@/components/UserAvatar.vue'))
const DatePicker = defineAsyncComponent(() => import('@/components/DatePicker.vue'))
const { t } = useAppI18n()

const props = defineProps({
  modelValue: {
    type: Object,
    default: () => ({}),
  },
  fields: {
    type: Array,
    default: () => [],
  },
  label: {
    type: String,
    default: '',
  },
  triggerLabel: {
    type: String,
    default: undefined,
  },
  applyOnChange: {
    type: Boolean,
    default: true,
  },
  disabled: {
    type: Boolean,
    default: false,
  },
})

const emit = defineEmits(['update:modelValue', 'apply', 'reset', 'flyout-search', 'flyout-more'])

const triggerId = useId()
const dateInputId = useId()
const panelId = computed(() => `${triggerId}-panel`)

const {
  rootEl,
  mainPanelEl,
  flyoutPanelEl,
  isMainOpen,
  activeFlyoutKey,
  mainPanelStyle,
  flyoutPanelStyle,
  toggleMain,
  closeMain,
  openFlyout,
  closeFlyout,
  pinActiveFlyout,
  onRowEnter,
  onRowLeave,
  onFlyoutEnter,
  onFlyoutLeave,
  updateFlyoutPosition,
} = useFilterMenuFlyout()

const flyoutSearchQuery = ref('')
const flyoutSearchEl = ref(null)
const flyoutListEl = ref(null)
const moreRequested = ref(false)
let suppressSearchEmit = false
let searchTimer = 0
let searchGeneration = 0

const activeField = computed(() =>
  props.fields.find((field) => field.type !== 'heading' && field.key === activeFlyoutKey.value) || null,
)

const activeCount = computed(() =>
  props.fields.filter((field) => isCountableActiveField(field)).length,
)

const hasActiveValues = computed(() => activeCount.value > 0)

const resolvedTriggerLabel = computed(
  () => props.triggerLabel ?? t('components.filterMenu.trigger'),
)

const triggerText = computed(() => {
  if (activeCount.value > 0) {
    if (props.triggerLabel == null) {
      return t('components.filterMenu.triggerActive', { count: activeCount.value })
    }
    return `${props.triggerLabel} (${activeCount.value})`
  }
  return resolvedTriggerLabel.value
})

const flyoutSearchActive = computed(() =>
  Boolean(activeField.value?.searchable && flyoutSearchQuery.value.trim()),
)

const flyoutSelectView = computed(() => {
  const field = activeField.value
  return filterOptionsView(field, props.modelValue?.[field?.key], flyoutSearchQuery.value)
})

const filteredFlyoutOptions = computed(() => flyoutSelectView.value.options)
const flyoutSearchHint = computed(() => flyoutSelectView.value.hint)

function requestMoreIfNearEnd() {
  const field = activeField.value
  const el = flyoutListEl.value
  if (!field?.incremental || !field.hasMore || field.loadingMore || moreRequested.value || !el) return
  if (el.scrollTop + el.clientHeight < el.scrollHeight - 32) return
  moreRequested.value = true
  emit('flyout-more', { key: field.key, query: flyoutSearchQuery.value.trim() })
}

function focusFirstRow() {
  nextTick(() => mainPanelEl.value?.querySelector('.filter-menu__row')?.focus())
}

function openFirstRow() {
  if (!isMainOpen.value) toggleMain()
  focusFirstRow()
}

function onTriggerClick(event) {
  toggleMain()
  if (event.detail === 0 && isMainOpen.value) focusFirstRow()
}

function onOptionKeydown(event) {
  if (event.isComposing || event.altKey || event.ctrlKey || event.metaKey) return
  if (event.target.tagName === 'INPUT' && !['ArrowDown', 'ArrowUp'].includes(event.key)) return
  const options = [...flyoutListEl.value.querySelectorAll('button.dropdown-item')]
  const index = nextOptionIndex(event.key, options.indexOf(event.target), options.length)
  if (index === null) return
  event.preventDefault()
  event.stopPropagation()
  pinActiveFlyout()
  options[index].focus()
}

watch(() => props.disabled, (disabled) => { if (disabled) closeMain() })

watch(activeFlyoutKey, (key) => {
  const field = activeField.value
  clearTimeout(searchTimer)
  searchGeneration += 1
  suppressSearchEmit = true
  flyoutSearchQuery.value = ''
  suppressSearchEmit = false
  moreRequested.value = false
  if (field?.incremental) emit('flyout-search', { key: field.key, query: '' })
  if (!key) return
  nextTick(() => {
    if (activeField.value?.searchable) flyoutSearchEl.value?.focus()
  })
})

watch(flyoutSearchQuery, (value) => {
  const field = activeField.value
  if (suppressSearchEmit || !field?.incremental) return
  const generation = ++searchGeneration
  clearTimeout(searchTimer)
  searchTimer = setTimeout(() => {
    if (generation !== searchGeneration) return
    moreRequested.value = false
    emit('flyout-search', { key: field.key, query: value.trim() })
  }, 250)
}, { flush: 'sync' })

watch(() => activeField.value?.loadingMore, (loading) => {
  if (loading) return
  moreRequested.value = false
  nextTick(() => requestMoreIfNearEnd())
})

watch(filteredFlyoutOptions, () => {
  if (!activeFlyoutKey.value) return
  nextTick(() => {
    const activeRow = mainPanelEl.value?.querySelector('.filter-menu__row--active')
    if (activeRow) {
      updateFlyoutPosition(activeRow)
    }
  })
})

function fieldKey(field) {
  if (field.type === 'heading') return `heading-${field.label}`
  return field.key
}

function isInteractiveField(field) {
  return field.type === 'select' || field.type === 'date'
}

function isFieldMultiple(field) {
  return Boolean(field?.type === 'select' && field.multiple)
}

function normalizeStoredSelectValue(field, value) {
  if (isEmptySelection(value)) return null
  if (field?.castToNumber) {
    const num = Number(value)
    return Number.isNaN(num) ? value : num
  }
  return value
}

function isEmptyValue(field) {
  const value = props.modelValue?.[field.key]
  return isFieldMultiple(field) ? !Array.isArray(value) || !value.length : isEmptySelection(value)
}

function isCountableActiveField(field) {
  if (!field || field.type === 'heading') return false
  if (isEmptyValue(field)) {
    const value = props.modelValue?.[field.key]
    return isFieldMultiple(field) && Array.isArray(value) && Array.isArray(field.defaultValue) && field.defaultValue.length > 0
  }
  if (field.defaultValue === undefined) return true
  return !valuesAreEqual(props.modelValue?.[field.key], field.defaultValue)
}

function getFieldRawValue(key) {
  return String(props.modelValue?.[key] ?? '')
}

function getSelectedOption(field) {
  if (!field || field.type !== 'select' || isEmptyValue(field)) return null
  const value = props.modelValue[field.key]
  return fieldOptions(field).find((opt) => valuesAreEqual(opt.value, value)) || null
}

function getOptionAvatarProps(opt) {
  const raw = opt?.raw
  if (!raw || typeof raw !== 'object') return null
  const userRef = raw.userRef ?? null
  const firstName = raw.firstName || ''
  const lastName = raw.lastName || ''
  if (!userRef && !firstName && !lastName) return null
  return {
    userRef,
    firstName,
    lastName,
    title: raw.searchLabel || raw.label || opt.label || '',
  }
}

const displayValues = computed(() => new Map(
  props.fields.filter(isInteractiveField).map((field) => [field, getFieldDisplayValue(field)]),
))

function getFieldDisplayValue(field) {
  if (isEmptyValue(field)) {
    if (field.type === 'select' && field.includeAllOption !== false) {
      return field.allLabel || t('components.selectBox.all')
    }
    return field.emptyLabel || '—'
  }

  if (field.type === 'date') {
    return getFieldRawValue(field.key)
  }

  if (field.type === 'select') {
    const value = props.modelValue[field.key]
    if (isFieldMultiple(field) && field.multipleLabelFormat === 'count') {
      return t('components.selectBox.selectedCount', { count: value.length })
    }
    return selectionLabel(fieldOptions(field), value, field.multiple)
  }

  return String(props.modelValue[field.key])
}

function isSelectValueActive(field, value) {
  if (value == null) return isEmptyValue(field)
  if (isFieldMultiple(field)) {
    const current = props.modelValue[field.key]
    if (!Array.isArray(current)) return false
    return current.some((item) => valuesAreEqual(item, value))
  }
  return valuesAreEqual(props.modelValue[field.key], value)
}

function patchModelValue(key, value) {
  emit('update:modelValue', {
    ...props.modelValue,
    [key]: value,
  })
}

function emitApplyIfNeeded() {
  if (props.applyOnChange) {
    emit('apply')
  }
}

function chooseSelectValue(field, value) {
  const normalized = normalizeStoredSelectValue(field, value)
  if (isFieldMultiple(field)) {
    patchModelValue(field.key, normalized === null ? [] : toggleSelection(props.modelValue[field.key], normalized))
  } else {
    patchModelValue(field.key, normalized ?? '')
    closeFlyout({ restoreFocus: true })
  }
  emitApplyIfNeeded()
}

function onDateChange(field, value) {
  patchModelValue(field.key, value || '')
  emitApplyIfNeeded()
}

function onRowClick(field, event) {
  if (!isInteractiveField(field)) return
  openFlyout(field.key, event.currentTarget, { pin: true })
  if (event.detail === 0 || event.type === 'keydown') {
    nextTick(() => {
      if (field.searchable) flyoutSearchEl.value?.focus()
      else flyoutPanelEl.value?.querySelector('button.dropdown-item, input')?.focus()
    })
  }
}

function handleReset() {
  const cleared = { ...props.modelValue }
  for (const field of props.fields) {
    if (field.type === 'heading') continue
    if (field.defaultValue !== undefined) {
      cleared[field.key] = field.defaultValue
    } else {
      cleared[field.key] = isFieldMultiple(field) ? [] : ''
    }
  }
  emit('update:modelValue', cleared)
  emit('reset')
  if (props.applyOnChange) {
    emit('apply')
  }
}

onBeforeUnmount(() => clearTimeout(searchTimer))
</script>

<style scoped lang="scss">
.filter-menu {
  --filter-menu-trigger-font-size: 1rem;
  --select-box-font-size: 0.875rem;
  --select-box-item-padding-y: 0.375rem;
  --select-box-item-padding-x: 0.75rem;
  --select-box-trigger-min-height: 38px;
  position: relative;
  min-width: 170px;
  line-height: 1.5;

  @media (width < $ui-bp-md) {
    min-width: 0;
    flex: 1 1 auto;
    max-width: 100%;
  }
}

.filter-menu__trigger {
  min-height: var(--select-box-trigger-min-height);
  padding: var(--select-box-item-padding-y) var(--select-box-item-padding-x);
  border: 1px solid var(--color-border);
  background-color: var(--color-primary-background);
  color: var(--color-primary-text);
  font-size: var(--filter-menu-trigger-font-size);
  line-height: 1.5;
  text-shadow: none;
  box-shadow: none;
  --bs-btn-box-shadow: none;
  --bs-btn-focus-box-shadow: none;
  --bs-btn-font-size: var(--filter-menu-trigger-font-size);
  --bs-btn-line-height: 1.5;
  --bs-btn-padding-y: var(--select-box-item-padding-y);
  --bs-btn-padding-x: var(--select-box-item-padding-x);
  white-space: nowrap;
  text-align: left;
  flex-shrink: 0;
  transition:
    background-color 0.3s ease,
    border-color 0.3s ease;

  &:hover:not(:disabled),
  &.filter-menu__trigger--open {
    background-color: var(--color-hover-background);
    box-shadow: none;
  }

  &:focus,
  &:focus-visible,
  &:active,
  &.show {
    box-shadow: none;
  }
}

.filter-menu__trigger-label {
  flex: 1 0 auto;
  min-width: 0;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
  font-size: inherit;
  line-height: inherit;
}

.filter-menu__trigger-chevron {
  width: var(--select-box-icon-size, 1.125em);
  height: var(--select-box-icon-size, 1.125em);
  flex-shrink: 0;
  transition: transform 0.2s ease;

  &--open {
    transform: rotate(180deg);
  }
}

.filter-menu__list {
  list-style: none;
  margin: 0;
  padding: 0;
}

.filter-menu__heading {
  padding: 0.375rem 0.75rem 0.25rem;
  font-size: 0.75rem;
  font-weight: 600;
  text-transform: uppercase;
  letter-spacing: 0.02em;
  color: var(--color-secondary-text);
  user-select: none;
}

.filter-menu__footer {
  padding: 0.5rem 0.75rem 0.625rem;
  border-top: 1px solid var(--color-border);
}

.filter-menu__date-body {
  padding: 0.625rem 0.75rem;
  display: flex;
  flex-direction: column;
  gap: 0.375rem;
}
</style>

<style lang="scss">
.filter-menu__panel.fixed-menu.dropdown-menu,
.filter-menu__flyout.fixed-menu.dropdown-menu {
  position: fixed;
  margin-top: 0;
  padding: 0;
  border: 1px solid var(--color-border);
  border-radius: 0.375rem;
  box-shadow: var(--ui-shadow-lg);
  overflow: visible;
  box-sizing: border-box;
  font-size: var(--select-box-font-size, 0.875rem);
  line-height: 1.5;
  background-color: var(--color-primary-background, var(--bs-body-bg));
  color: var(--color-primary-text, var(--bs-body-color));
}

.filter-menu__panel .filter-menu__row {
  display: flex;
  align-items: center;
  gap: 0.625rem;
  width: 100%;
  margin: 0;
  padding: var(--select-box-item-padding-y, 0.375rem) var(--select-box-item-padding-x, 0.75rem);
  border: 0;
  background-color: transparent;
  color: var(--color-primary-text);
  font-size: 1em;
  line-height: 1.5;
  font-weight: 400;
  text-align: left;
  cursor: pointer;
  transition: background-color 0.3s ease, color 0.3s ease;

  &:hover,
  &.filter-menu__row--active {
    background-color: var(--color-hover-background);
    color: var(--color-primary-text);
  }
}

.filter-menu__panel .filter-menu__row-label {
  flex: 1 1 0;
  min-width: 0;
  font-weight: 500;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.filter-menu__panel .filter-menu__row-value {
  flex: 0 1 auto;
  max-width: 45%;
  min-width: 0;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
  text-align: right;
  font-size: 0.8125rem;
}

.filter-menu__panel .filter-menu__row-chevron {
  flex: 0 0 auto;
  width: 1em;
  height: 1em;
  opacity: 0.75;
}

.filter-menu__flyout .dropdown-menu-list {
  list-style: none;
  margin: 0;
  padding: 0;
  flex: none;
  height: auto;
  max-height: min(260px, 70vh);
  min-height: auto;
  overflow-y: auto;
  overflow-x: hidden;
}

.filter-menu__flyout .dropdown-item {
  color: var(--color-primary-text);
  background-color: transparent;
  font-size: 1em;
  line-height: 1.5;
  padding: var(--select-box-item-padding-y, 0.375rem) var(--select-box-item-padding-x, 0.75rem);
  display: block;
  width: 100%;
  text-align: left;
  text-decoration: none;
  border: 0;
  cursor: pointer;
  white-space: normal;
  overflow-wrap: break-word;

  &:hover {
    background-color: var(--color-hover-background);
  }

  &.active {
    background-color: color-mix(in srgb, var(--color-accent, #0d6efd) 12%, transparent);
    color: var(--color-accent, #0d6efd);
  }

  &.filter-menu__option-with-avatar,
  &.filter-menu__option--multiple {
    display: flex;
    align-items: center;
    gap: 0.5rem;
  }
}

.filter-menu__row-value-text {
  display: block;
  min-width: 0;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.filter-menu__option-label {
  display: block;
  flex: 1 1 auto;
  min-width: 0;
  white-space: normal;
  overflow-wrap: break-word;
}

.filter-menu__panel .filter-menu__tooltip,
.filter-menu__flyout .filter-menu__tooltip {
  display: contents;
}

.filter-menu__panel .filter-menu__row:focus-visible,
.filter-menu__flyout .dropdown-item:focus-visible {
  outline: 2px solid var(--color-accent, var(--bs-primary));
  outline-offset: -2px;
}

.filter-menu__row-value-with-avatar {
  display: inline-flex;
  align-items: center;
  justify-content: flex-end;
  gap: 0.375rem;
  max-width: 100%;
  min-width: 0;
}

.filter-menu__search-hint {
  margin: 0;
  padding: 0.35rem 0.75rem 0.5rem;
  color: var(--ui-text-muted, var(--color-secondary-text));
  font-size: 0.8125rem;
}

.filter-menu__flyout .filter-menu__search {
  flex-shrink: 0;
  --search-input-font-size: 1em;
  --search-input-border-radius: 0;
  --search-input-padding-start-no-icon: var(--select-box-item-padding-x, 0.75rem);
}
</style>
