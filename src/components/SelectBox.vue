<template>
    <div class="select-box" ref="rootEl" @focusout="onFocusOut" v-csp-style="rootCssVars" v-bind="$attrs">
        <label v-if="label" class="form-label mb-1" :for="triggerId">{{ label }}</label>
        <div class="dropdown" :class="{ 'is-open': isOpen }" @pointerenter="onHoverZoneEnter" @pointerleave="onHoverZoneLeave">
            <button ref="triggerEl" :id="triggerId" @keydown="onListKeydown" class="btn btn-light w-100 d-flex align-items-center justify-content-between select-trigger" :class="{ 'select-trigger--open': isOpen, 'select-trigger--open-up': isOpen && menuOpensUpward, }" type="button" :disabled="disabled" :aria-label="triggerAriaLabel" :aria-expanded="isOpen" :aria-controls="listboxId" aria-haspopup="listbox" @click="toggle" @blur="$emit('blur')">
                <span class="select-trigger-slot d-flex align-items-center flex-grow-1" :class="{ 'me-2': !hideChevron }">
                    <slot name="selected" :option="selectedOption" :label="currentLabel">
                        <span class="value-text">{{ currentLabel }}</span>
                    </slot>
                </span>
                <span v-if="!hideChevron" class="d-inline-flex align-items-center select-trigger-chevron" :class="{ 'select-trigger-chevron--open': isOpen }" aria-hidden="true"><LucideIcon name="ChevronDown" class="icon-center" /></span>
            </button>
            <Transition name="select-box-side" :css="placement === 'right'">
                <div v-if="isOpen" ref="menuAnchorEl" class="dropdown-menu show" :popover="menuTopLayer ? 'manual' : undefined" :class="{ 'dropdown-menu--top-layer': menuTopLayer, 'dropdown-menu--up': menuOpensUpward, 'dropdown-menu--side': placement === 'right', 'dropdown-menu--align-center': placement === 'right' && placementAlign === 'center', 'select-box-menu--uniform-font': uniformDropdownListFont, [dropdownMenuClass]: Boolean(dropdownMenuClass), }" v-csp-style="menuStyle">
                    <SearchInput v-if="searchable" ref="searchInputEl" v-model="searchQuery" class="select-box-search" layout="fill" :placeholder="resolvedSearchPlaceholder" @keydown="onListKeydown"/>
                    <span v-if="!listOptions.length" class="dropdown-item dropdown-item--empty" role="status">{{ t('components.selectBox.nothingFound') }}</span>
                    <div :id="listboxId" ref="listContainerRef" class="dropdown-menu-list" :class="{ 'virtual-list-container': virtualized }"
                        role="listbox" :aria-labelledby="triggerId" :aria-multiselectable="multiple" @scroll="onListScroll">
                        <div :class="{ 'virtual-list-spacer': virtualized }" v-csp-style="virtualized ? virtualSpacerStyle : undefined">
                            <div :class="{ 'virtual-list-inner': virtualized }" v-csp-style="virtualized ? virtualInnerStyle : undefined">
                                <button v-for="opt in visibleOptions" :key="opt.key" type="button" class="dropdown-item"
                                    :class="{ active: opt.selected, 'multi-line': !opt.all }" v-csp-style="getDropdownItemStyle(opt)"
                                    role="option" :aria-selected="opt.selected" :aria-posinset="opt.index + 1" :aria-setsize="listOptions.length"
                                    tabindex="-1" @click="choose(opt.value)" @keydown="onListKeydown($event, opt.index)">
                                    <template v-if="opt.all">{{ opt.label }}</template>
                                    <slot v-else name="option" :option="opt.raw" :label="opt.label" :value="opt.value" :active="opt.selected" :depth="getOptionDepth(opt.raw)">
                                        <span :class="{ 'select-box-option-row': showChecks }">
                                            <SelectOptionMark v-if="showChecks" class="select-box-option-checkbox" :checked="opt.selected"/>
                                            <span v-if="hasNestedLayout(opt)" class="select-box-nested-option" :title="getOptionTitle(opt)">
                                                <span v-if="getSecondaryLabel(opt.raw)" class="select-box-nested-option__secondary">{{ getSecondaryLabel(opt.raw) }}</span>
                                                <span class="select-box-nested-option__primary">{{ opt.label }}</span>
                                            </span>
                                            <span v-else class="select-box-option-label">{{ opt.label }}</span>
                                        </span>
                                    </slot>
                                </button>
                            </div>
                        </div>
                    </div>
                </div>
            </Transition>
        </div>
    </div>
</template>

<script setup>
import { computed, ref, onMounted, onBeforeUnmount, watch, nextTick, useId } from 'vue'
import LucideIcon from '@/components/LucideIcon.vue'
import SearchInput from '@/components/SearchInput.vue'
import SelectOptionMark from '@/components/SelectOptionMark.vue'
import { nextOptionIndex, normalizeSelectOptions, selectionLabel, toggleSelection, valuesAreEqual } from '@/js/utils/selectOptions.js'
import { useAppI18n } from '@/i18n/useAppI18n.js'
import { useSelectBoxMenuPosition } from '@/composables/useSelectBoxMenuPosition.js'

defineOptions({ inheritAttrs: false })

const { t } = useAppI18n()

const props = defineProps({
    modelValue: { type: [String, Number, Boolean, Object, Array, null], default: null },
    options: { type: Array, default: () => [] },
    id: { type: String, default: '' },
    label: { type: String, default: '' },
    ariaLabel: { type: String, default: '' },
    disabled: { type: Boolean, default: false },
    clearable: { type: Boolean, default: false },
    includeAllOption: { type: Boolean, default: true },
    allLabel: { type: String, default: undefined },
    valueKey: { type: String, default: 'id' },
    labelKey: { type: String, default: 'name' },
    size: { type: String, default: 'md' },
    castToNumber: { type: Boolean, default: false },
    currentLabelFormatter: { type: Function, default: null },
    fullWidth: { type: Boolean, default: true },
    maxSelectedChars: { type: [Number, null], default: null },
    hideChevron: { type: Boolean, default: false },
    dropdownAnchorRef: { type: Object, default: null },
    searchable: { type: Boolean, default: false },
    searchPlaceholder: { type: String, default: undefined },
    searchByFirstLetters: { type: Boolean, default: false },
    /** Ключ доп. поля в объекте опции для поиска (помимо label); пусто — только label */
    searchExtraKey: { type: String, default: '' },
    /** false — не фильтровать options локально (удалённый поиск через @search) */
    filterLocalOptions: { type: Boolean, default: true },
    multiple: { type: Boolean, default: false },
    showCheckboxesWhenMultiple: { type: Boolean, default: false },
    multipleLabelFormat: { type: String, default: 'list', validator: (v) => ['count', 'list'].includes(v) },
    virtualized: { type: Boolean, default: false },
    itemHeight: { type: Number, default: 36 },
    overscan: { type: Number, default: 6 },
    /** Минимальная ширина выпадающего меню (может быть шире триггера) */
    dropdownMinWidth: { type: Number, default: 0 },
    /** Доп. класс на выпадающее меню */
    dropdownMenuClass: { type: String, default: '' },
    /** Одинаковый размер шрифта у всех пунктов списка, включая active (компактные тулбары) */
    uniformDropdownListFont: { type: Boolean, default: false },
    /** Ключ глубины вложенности в объекте опции (пусто — без иерархии) */
    depthKey: { type: String, default: '' },
    /** Доп. отступ слева на уровень вложенности, rem; 0 — без отступа */
    optionIndentPerLevel: { type: Number, default: 0 },
    /** Ключ доп. подписи (вторая строка) в объекте опции */
    secondaryLabelKey: { type: String, default: '' },
    /** Размер шрифта основной подписи вложенного пункта; пусто — как у списка */
    nestedOptionFontSize: { type: String, default: '' },
    /** Размер шрифта доп. подписи; пусто — как у списка */
    nestedSecondaryFontSize: { type: String, default: '' },
    /** Сторона раскрытия меню: 'bottom' (по умолчанию) — под триггером, 'right' — сбоку справа (для пунктов-подменю) */
    placement: { type: String, default: 'bottom', validator: (v) => ['bottom', 'right'].includes(v) },
    /** Зазор в px между триггером и меню при placement="right" (0 — меню примыкает к триггеру) */
    placementGap: { type: Number, default: 4 },
    /** Вертикальное выравнивание меню при placement="right": 'start' (по умолчанию, верх меню = верх триггера) | 'center' (центр меню = центр триггера) */
    placementAlign: { type: String, default: 'start', validator: (v) => ['start', 'center'].includes(v) },
    /** Открывать выпадающий список при наведении (удобно для подменю, напр. выбор темы в SettingsMenu) */
    openOnHover: { type: Boolean, default: false },
    /** Задержка закрытия при уходе курсора, ms — чтобы успеть перейти с триггера на меню */
    hoverCloseDelay: { type: Number, default: 120 },
    /**
     * compact — список не выше 260px.
     * screen — список тянется до края окна, как до ограничения высоты.
     */
    menuMode: { type: String, default: 'compact', validator: (v) => ['compact', 'screen'].includes(v) },
})

const emit = defineEmits(['update:modelValue', 'change', 'blur', 'search', 'load-more'])

const LOAD_MORE_THRESHOLD_PX = 48
let loadMoreEmittedForBatch = false

const generatedId = useId()
const triggerId = computed(() => props.id || generatedId)
const listboxId = computed(() => `${triggerId.value}-listbox`)
const triggerAriaLabel = computed(() => (props.label ? undefined : (props.ariaLabel || undefined)))

const rootCssVars = computed(() => {
    const vars = {}
    if (props.optionIndentPerLevel) {
        vars['--select-box-nested-indent-per-level'] = `${props.optionIndentPerLevel}rem`
    }
    if (props.nestedOptionFontSize) {
        vars['--select-box-nested-font-size'] = props.nestedOptionFontSize
    }
    if (props.nestedSecondaryFontSize) {
        vars['--select-box-nested-secondary-font-size'] = props.nestedSecondaryFontSize
    }
    return Object.keys(vars).length ? vars : undefined
})

function getOptionDepth(raw) {
    if (!props.depthKey || raw == null || typeof raw !== 'object') return 0
    const value = raw[props.depthKey]
    const num = Number(value)
    return Number.isFinite(num) ? Math.max(0, num) : 0
}

function getSecondaryLabel(raw) {
    if (!props.secondaryLabelKey || raw == null || typeof raw !== 'object') return ''
    const value = raw[props.secondaryLabelKey]
    if (value == null) return ''
    const text = String(value).trim()
    return text || ''
}

function hasNestedLayout(opt) {
    return getOptionDepth(opt.raw) > 0 || Boolean(getSecondaryLabel(opt.raw))
}

function getOptionTitle(opt) {
    const secondary = getSecondaryLabel(opt.raw)
    if (secondary) return `${secondary} › ${opt.label}`
    return opt.label
}

function getDropdownItemStyle(opt) {
    const depth = getOptionDepth(opt.raw)
    const style = props.virtualized ? { minHeight: props.itemHeight + 'px' } : {}
    if (depth > 0 && props.optionIndentPerLevel > 0) {
        style.paddingLeft = 'calc(var(--select-box-item-padding-x) + ' + depth * props.optionIndentPerLevel + 'rem)'
    }
    return style
}

const normalizedOptions = computed(() => normalizeSelectOptions(props.options, props.valueKey, props.labelKey))
const showChecks = computed(() => props.multiple && props.showCheckboxesWhenMultiple)

function matchesFirstLetters(label, query) {
    const words = (label || '').split(/[\s-]+/).filter(Boolean)
    const q = query.toLowerCase()
    let wordIdx = 0
    let charIdx = 0
    while (charIdx < q.length && wordIdx < words.length) {
        const firstChar = words[wordIdx].charAt(0).toLowerCase()
        if (firstChar === q.charAt(charIdx)) charIdx++
        wordIdx++
    }
    return charIdx === q.length
}

const searchQuery = ref('')
const hasActiveSearch = computed(() => props.searchable && searchQuery.value.trim().length > 0)

function getSearchExtraText(opt) {
    if (!props.searchExtraKey || opt?.raw == null || typeof opt.raw !== 'object') return ''
    const value = opt.raw[props.searchExtraKey]
    if (value == null) return ''
    return String(value).trim()
}

const filteredOptions = computed(() => {
    if (!props.searchable || !searchQuery.value.trim() || !props.filterLocalOptions) {
        return normalizedOptions.value
    }
    const query = searchQuery.value.trim().toLowerCase()
    return normalizedOptions.value.filter((opt) =>
        opt.label.toLowerCase().includes(query)
        || getSearchExtraText(opt).toLowerCase().includes(query)
        || (props.searchByFirstLetters && matchesFirstLetters(opt.label, query)),
    )
})

const triggerEl = ref(null)
const isOpen = ref(false)
const rootEl = ref(null)
const menuAnchorEl = ref(null)
let suppressOutsideClick = false

const { menuTopLayer, menuOpensUpward, menuStyle, updateMenuPosition } = useSelectBoxMenuPosition({
    props,
    rootEl,
    menuEl: menuAnchorEl,
    isOpen,
    onTriggerHidden: () => close(),
})
const searchInputEl = ref(null)
let hoverCloseTimer = null

function clearHoverCloseTimer() {
    if (hoverCloseTimer !== null) {
        clearTimeout(hoverCloseTimer)
        hoverCloseTimer = null
    }
}

function scheduleHoverClose() {
    if (!props.openOnHover) return
    clearHoverCloseTimer()
    hoverCloseTimer = setTimeout(() => {
        close()
        hoverCloseTimer = null
    }, props.hoverCloseDelay)
}

function onHoverZoneEnter(event) {
    if (event.pointerType === 'touch') return
    if (!props.openOnHover || props.disabled) return
    clearHoverCloseTimer()
    open()
}

function onHoverZoneLeave(event) {
    if (event.pointerType === 'touch') return
    if (!props.openOnHover) return
    scheduleHoverClose()
}

function open(focusIndex = null) {
    if (props.disabled || isOpen.value) return
    isOpen.value = true
    // Иначе document click того же жеста закрывает меню (Яндекс.Браузер, searchable).
    suppressOutsideClick = true
    nextTick(() => {
        updateMenuPosition()
        requestAnimationFrame(() => {
            updateMenuPosition()
            if (!isOpen.value) return
            if (focusIndex !== null) {
                focusOption(focusIndex)
            } else if (props.searchable) {
                searchInputEl.value?.focus({ preventScroll: true })
            }
            requestAnimationFrame(() => {
                suppressOutsideClick = false
            })
        })
    })
    if (props.virtualized) {
        startIndex.value = 0
        endIndex.value = 0
        nextTick(() => {
            if (listContainerRef.value) {
                listContainerRef.value.scrollTop = 0
                updateVisibleRange()
            }
        })
    }
}

function toggle(event) {
    if (props.disabled) return
    if (isOpen.value) close()
    else if (event.detail === 0 && !props.searchable) {
        open(Math.max(0, listOptions.value.findIndex((opt) => isSelected(opt.value))))
    } else open()
}

function onFocusOut(event) {
    if (isOpen.value && event.relatedTarget && !rootEl.value?.contains(event.relatedTarget)) close()
}

async function focusOption(index) {
    const list = listContainerRef.value
    if (!list || !listOptions.value[index]) return
    if (props.virtualized) {
        const top = index * props.itemHeight
        if (top < list.scrollTop) list.scrollTop = top
        else if (top + props.itemHeight > list.scrollTop + list.clientHeight) {
            list.scrollTop = top + props.itemHeight - list.clientHeight
        }
        updateVisibleRange()
        await nextTick()
    }
    list.querySelector('[aria-posinset="' + (index + 1) + '"]')?.focus()
}

function onListKeydown(event, current = -1) {
    if (props.disabled || event.isComposing || event.altKey || event.ctrlKey || event.metaKey) return
    if (event.key === 'Escape' && isOpen.value) {
        event.preventDefault()
        event.stopPropagation()
        close()
        triggerEl.value?.focus()
        return
    }
    if (event.target.tagName === 'INPUT' && !['ArrowDown', 'ArrowUp'].includes(event.key)) return
    const index = nextOptionIndex(event.key, current, listOptions.value.length)
    if (index === null) return
    event.preventDefault()
    event.stopPropagation()
    if (isOpen.value) focusOption(index)
    else open(index)
}

function close() {
    clearHoverCloseTimer()
    suppressOutsideClick = false
    isOpen.value = false
    searchQuery.value = ''
    menuOpensUpward.value = false
}

function coerce(val) {
    if (val === null || val === undefined) return null
    if (props.castToNumber) {
        const n = Number(val)
        return Number.isFinite(n) ? n : null
    }
    return val
}

function choose(value) {
    if (props.disabled) return
    const next = props.multiple
        ? (value == null ? [] : toggleSelection(props.modelValue, coerce(value)))
        : coerce(value)
    emit('update:modelValue', next)
    emit('change', next)
    if (!props.multiple) {
        close()
        triggerEl.value?.focus({ preventScroll: true })
    }
}

const resolvedAllLabel = computed(
    () => props.allLabel ?? t('components.selectBox.notSelected'),
)
const resolvedSearchPlaceholder = computed(
    () => props.searchPlaceholder ?? t('components.selectBox.searchPlaceholder'),
)

const rawCurrentLabel = computed(() => {
    if (props.multiple && Array.isArray(props.modelValue)) {
        if (!props.modelValue.length) return resolvedAllLabel.value
        if (props.multipleLabelFormat === 'count' && props.modelValue.length > 1) {
            return t('components.selectBox.selectedCount', { count: props.modelValue.length })
        }
        return selectionLabel(normalizedOptions.value, props.modelValue, true)
    }
    if (props.modelValue === null || props.modelValue === undefined || props.modelValue === '') {
        return resolvedAllLabel.value
    }
    const found = normalizedOptions.value.find(o => valuesAreEqual(o.value, props.modelValue))
    if (!found) return resolvedAllLabel.value
    if (typeof props.currentLabelFormatter === 'function') {
        try { return props.currentLabelFormatter({ option: found.raw, value: found.value, label: found.label }) } catch { return found.label }
    }
    return found.label
})

const currentLabel = computed(() => {
    const label = rawCurrentLabel.value ?? ''
    const limit = props.maxSelectedChars
    if (typeof limit === 'number' && limit > 0 && label.length > limit) {
        return label.slice(0, Math.max(0, limit - 1)) + '…'
    }
    return label
})

const selectedOption = computed(() => {
    const found = normalizedOptions.value.find(o => valuesAreEqual(o.value, props.modelValue))
    return found ? found.raw : null
})

function isSelected(val) {
    if (props.multiple && Array.isArray(props.modelValue)) {
        return props.modelValue.some((item) => valuesAreEqual(item, val))
    }
    return valuesAreEqual(props.modelValue, val)
}

function handleClickOutside(e) {
    if (suppressOutsideClick || !isOpen.value) return
    const root = rootEl.value
    if (!root) return
    if (menuAnchorEl.value?.contains(e.target)) return
    if (root.contains(e.target)) return
    close()
    // label[for=trigger]: иначе после close браузер кликнет кнопку и снова откроет меню.
    const label = e.target instanceof Element ? e.target.closest('label') : null
    if (label?.htmlFor && label.htmlFor === triggerId.value) {
        e.preventDefault()
    }
}

const listContainerRef = ref(null)
const startIndex = ref(0)
const endIndex = ref(0)

const listOptions = computed(() => {
    const list = filteredOptions.value
    if (props.includeAllOption && !hasActiveSearch.value) {
        return [{ key: '__all__', all: true, value: null, label: resolvedAllLabel.value, raw: null }, ...list]
    }
    return list
})

const totalHeight = computed(() => (props.virtualized ? listOptions.value.length * props.itemHeight : 0))
const virtualSpacerStyle = computed(() => ({
    height: `${totalHeight.value}px`,
    position: 'relative',
}))
const virtualInnerStyle = computed(() => ({
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    transform: `translateY(${virtualOffsetY.value}px)`,
}))
const visibleOptions = computed(() => {
    const start = props.virtualized ? startIndex.value : 0
    const list = listOptions.value
    const visible = props.virtualized ? list.slice(start, endIndex.value) : list
    return visible.map((opt, index) => ({
        ...opt,
        index: start + index,
        selected: opt.all && props.multiple ? !props.modelValue?.length : isSelected(opt.value),
    }))
})
const virtualOffsetY = computed(() => (props.virtualized ? startIndex.value * props.itemHeight : 0))

function updateVisibleRange() {
    if (!props.virtualized || !listContainerRef.value) return
    const el = listContainerRef.value
    const scrollTop = el.scrollTop
    const count = listOptions.value.length
    const start = Math.max(0, Math.floor(scrollTop / props.itemHeight) - props.overscan)
    const end = Math.min(count, Math.ceil((scrollTop + el.clientHeight) / props.itemHeight) + props.overscan)
    startIndex.value = start
    endIndex.value = end
}

function maybeEmitLoadMore() {
    const el = listContainerRef.value
    if (!el || loadMoreEmittedForBatch) return
    const nearBottom = el.scrollTop + el.clientHeight >= el.scrollHeight - LOAD_MORE_THRESHOLD_PX
    if (!nearBottom) return
    loadMoreEmittedForBatch = true
    emit('load-more')
}

function onListScroll() {
    updateVisibleRange()
    maybeEmitLoadMore()
}

onMounted(() => {
    document.addEventListener('click', handleClickOutside, true)
})
onBeforeUnmount(() => {
    clearHoverCloseTimer()
    document.removeEventListener('click', handleClickOutside, true)
})

watch(() => props.disabled, (disabled) => { if (disabled) close() })

watch([() => listOptions.value.length, isOpen], () => {
    loadMoreEmittedForBatch = false
    nextTick(() => {
        if (props.virtualized && isOpen.value) {
            updateVisibleRange()
        }
        if (isOpen.value) {
            maybeEmitLoadMore()
        }
    })
})

watch(searchQuery, (value) => {
    loadMoreEmittedForBatch = false
    emit('search', String(value || ''))
    if (isOpen.value && listContainerRef.value) {
        listContainerRef.value.scrollTop = 0
        if (props.virtualized) {
            nextTick(updateVisibleRange)
        }
    }
})
</script>

<style scoped lang="scss">
@import "./SelectBox.scoped.scss";
</style>