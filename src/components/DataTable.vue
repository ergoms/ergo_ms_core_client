<template>
  <div class="data-table">
    <div v-if="useCards" class="data-table-cards" :role="ariaLabel ? 'group' : undefined" :aria-label="ariaLabel || undefined">
      <div v-if="sortableColumns.length" class="data-table-cards__sort" role="toolbar" :aria-label="t('components.dataTable.sortToolbar')">
        <button v-for="column in sortableColumns" :key="column.key" type="button" class="data-table-sort data-table-sort--chip" :class="{ 'data-table-sort--active': isSortedColumn(column) }" :aria-label="t('components.dataTable.sortColumn', { column: column.label })" :aria-pressed="isSortedColumn(column)" @click="handleSort(column)">
          <span>{{ column.label }}</span>
          <component :is="sortIcon(column)" :size="14" aria-hidden="true" />
        </button>
      </div>
      <div v-if="!hasRows" class="data-table-cards__empty">
        <slot name="empty">{{ resolvedEmptyText }}</slot>
      </div>
      <template v-else>
        <div v-for="{ group, rows } in rowBlocks" :key="group?.key ?? 'flat'" :class="group ? 'data-table-group-block' : 'data-table-flat'">
          <div v-if="group" class="data-table-group-title">
            <slot name="group-header" :group="group">{{ group.label }}</slot>
          </div>
          <article v-for="{ item, idx, key, attrs } in rows" :key="key" class="data-table-card" v-bind="attrs">
            <div v-if="showNumberColumn" class="data-table-card__meta text-muted">
              № {{ displayNumberOffset + idx + 1 }}
            </div>
            <div v-for="column in cardBodyColumns" :key="column.key" class="data-table-card__row">
              <div v-if="column.label" class="data-table-card__label">{{ column.label }}</div>
              <div class="data-table-card__value" :class="column.cellClass">
                <slot :name="`cell-${column.key}`" :item="item" :index="idx" :column="column">
                  {{ getCellValue(item, column) }}
                </slot>
              </div>
            </div>
            <div v-if="actionsColumn" class="data-table-card__actions" @click.stop>
              <slot :name="`cell-${actionsColumn.key}`" :item="item" :index="idx" :column="actionsColumn">
                {{ getCellValue(item, actionsColumn) }}
              </slot>
            </div>
            <DataTableRowDetails v-if="hasRowDetails && !group" :open="rowExpanded(item, idx)" @click.stop><slot name="row-details" :item="item" :index="idx" /></DataTableRowDetails>
          </article>
        </div>
      </template>
    </div>

    <div v-else class="table-responsive">
      <table class="table table-hover align-middle mb-0" :class="tableClass" :aria-label="ariaLabel || undefined">
        <thead class="data-table-header">
          <tr>
            <th v-if="showNumberColumn" class="data-table__number">№</th>
            <th v-for="column in visibleColumns" :key="column.key" :class="[column.headerClass, { 'data-table-header--sortable': column.sortable }]" :style="column.headerStyle" :aria-sort="ariaSort(column)">
              <button v-if="column.sortable" type="button" class="data-table-sort" :class="{ 'data-table-sort--active': isSortedColumn(column) }" :aria-label="t('components.dataTable.sortColumn', { column: column.label })" @click="handleSort(column)">
                <span>{{ column.label }}</span>
                <component :is="sortIcon(column)" :size="14" aria-hidden="true"/>
              </button>
              <template v-else>{{ column.label }}</template>
            </th>
          </tr>
        </thead>
        <tbody>
          <tr v-if="!hasRows" class="data-table-empty-row">
            <td :colspan="totalColumnCount" class="data-table-empty-cell">
              <slot name="empty">{{ resolvedEmptyText }}</slot>
            </td>
          </tr>
          <template v-for="{ group, rows } in rowBlocks" v-else :key="group?.key ?? 'flat'">
            <tr v-if="group" class="data-table-group">
              <td :colspan="totalColumnCount">
                <slot name="group-header" :group="group">{{ group.label }}</slot>
              </td>
            </tr>
            <template v-for="{ item, idx, key, attrs } in rows" :key="key">
              <tr v-bind="attrs">
                <td v-if="showNumberColumn" class="text-muted">{{ displayNumberOffset + idx + 1 }}</td>
                <td v-for="column in visibleColumns" :key="column.key" :class="column.cellClass" :style="column.cellStyle">
                  <slot :name="`cell-${column.key}`" :item="item" :index="idx" :column="column">
                    {{ getCellValue(item, column) }}
                  </slot>
                </td>
              </tr>
              <tr v-if="hasRowDetails && !group" class="data-table-details-row" :class="{ 'data-table-details-row--open': rowExpanded(item, idx) }">
                <td :colspan="totalColumnCount" class="data-table-details-cell">
                  <DataTableRowDetails :open="rowExpanded(item, idx)"><slot name="row-details" :item="item" :index="idx" /></DataTableRowDetails>
                </td>
              </tr>
            </template>
          </template>
        </tbody>
        <tfoot v-if="hasFooter && hasRows">
          <slot name="footer" :colspan="totalColumnCount" />
        </tfoot>
      </table>
    </div>

    <Pagination v-if="showPagination" :model-value="currentPage" :total-pages="totalPages" :total-items="paginationTotalItems" :page-size="itemsPerPage" :visible-count="displayItems.length" :variant="paginationVariant" layout="toolbar" :has-next-page="paginationHasNext" :has-previous-page="paginationHasPrevious" @update:model-value="handlePageChange"/>
  </div>
</template>

<script setup>
import { computed, useSlots } from 'vue'
import { ArrowUpDown, ChevronDown, ChevronUp } from '@lucide/vue'
import DataTableRowDetails from '@/components/DataTableRowDetails.vue'
import Pagination from '@/components/Pagination.vue'
import { BREAKPOINTS, useBreakpoint } from '@/composables/useBreakpoint.js'
import { useAppI18n } from '@/i18n/useAppI18n.js'

const { t } = useAppI18n()

const props = defineProps({
  items: {
    type: Array,
    required: true,
    default: () => []
  },
  columns: {
    type: Array,
    required: true,
    default: () => []
  },
  showNumberColumn: {
    type: Boolean,
    default: true
  },
  numberOffset: {
    type: Number,
    default: 0
  },
  ariaLabel: { type: String, default: '' },
  tableClass: {
    type: String,
    default: ''
  },
  rowClass: {
    type: [String, Function],
    default: ''
  },
  clickable: {
    type: [Boolean, Function],
    default: false,
  },
  getItemKey: {
    type: Function,
    default: (item, index) => item?.id ?? index
  },
  /** С слотом #row-details: раскрыта ли подстрока под строкой (item, index) → boolean. Группы не поддерживаются. */
  isRowExpanded: {
    type: Function,
    default: null,
  },
  // Пагинация
  enablePagination: {
    type: Boolean,
    default: false
  },
  currentPage: {
    type: Number,
    default: 1
  },
  itemsPerPage: {
    type: Number,
    default: 10
  },
  totalItems: {
    type: Number,
    default: null
  },
  /** Серверная пагинация: has_next / has_previous; при totalItems — полный блок страниц */
  hasNextPage: {
    type: Boolean,
    default: null,
  },
  hasPreviousPage: {
    type: Boolean,
    default: null,
  },
  emptyText: {
    type: String,
    default: undefined,
  },
  /**
   * Брейкпоинт, ниже которого таблица становится карточками.
   * 'sm' | 'md' | 'lg' | 'xl' | 'xxl' | 'never'
   */
  cardsBelow: {
    type: String,
    default: 'sm',
    validator: (value) => ['sm', 'md', 'lg', 'xl', 'xxl', 'never', ''].includes(value),
  },
  sortKey: {
    type: String,
    default: '',
  },
  sortDirection: {
    type: String,
    default: 'asc',
    validator: (value) => ['asc', 'desc'].includes(value),
  },
  /**
   * Группы строк вместо плоского списка: [{ key, label, items, meta }].
   * С пагинацией не сочетается — Pagination не рендерится.
   */
  groups: {
    type: Array,
    default: null,
  },
})

const slots = useSlots()
const hasFooter = computed(() => Boolean(slots.footer))
const hasRowDetails = computed(() => Boolean(slots['row-details']))

function rowExpanded(item, idx) {
  return typeof props.isRowExpanded === 'function' && Boolean(props.isRowExpanded(item, idx))
}

const emit = defineEmits(['rowClick', 'update:currentPage', 'pageChange', 'update:sortKey', 'update:sortDirection'])

const resolvedEmptyText = computed(
  () => props.emptyText ?? t('components.dataTable.noData'),
)

const { width, isSmUp } = useBreakpoint()

function isColumnVisible(column) {
  if (column.hideOnCompact === true && width.value < BREAKPOINTS.md) {
    return false
  }
  const hideBelow = column.hideBelow
  if (!hideBelow) {
    return true
  }
  const minWidth = BREAKPOINTS[hideBelow]
  if (minWidth == null) {
    return true
  }
  return width.value >= minWidth
}

const visibleColumns = computed(() => props.columns.filter(isColumnVisible))

const useCards = computed(() => {
  if (!props.cardsBelow || props.cardsBelow === 'never') {
    return false
  }
  const minWidth = BREAKPOINTS[props.cardsBelow]
  if (minWidth == null) {
    return false
  }
  return width.value < minWidth
})

function isActionsColumn(column) {
  return column.key === 'actions' || column.cardRole === 'actions'
}

const actionsColumn = computed(() =>
  visibleColumns.value.find(isActionsColumn) || null,
)

const cardBodyColumns = computed(() =>
  visibleColumns.value.filter((column) => !isActionsColumn(column)),
)

const sortableColumns = computed(() =>
  visibleColumns.value.filter((column) => column.sortable),
)

function isSortedColumn(column) {
  return Boolean(column?.sortable && column.key && props.sortKey === column.key)
}

function ariaSort(column) {
  if (!column?.sortable) {
    return undefined
  }
  if (!isSortedColumn(column)) {
    return 'none'
  }
  return props.sortDirection === 'desc' ? 'descending' : 'ascending'
}

function sortIcon(column) {
  if (!isSortedColumn(column)) {
    return ArrowUpDown
  }
  return props.sortDirection === 'desc' ? ChevronDown : ChevronUp
}

function handleSort(column) {
  if (!column?.sortable || !column.key) {
    return
  }
  if (props.sortKey === column.key) {
    emit('update:sortDirection', props.sortDirection === 'asc' ? 'desc' : 'asc')
    return
  }
  emit('update:sortKey', column.key)
  emit('update:sortDirection', 'asc')
}

function getCellValue(item, column) {
  if (column.value) {
    return typeof column.value === 'function' ? column.value(item) : item[column.value]
  }
  return item[column.key] ?? ''
}

function rowIsClickable(item, idx) {
  if (typeof props.clickable === 'function') {
    return Boolean(props.clickable(item, idx))
  }
  return Boolean(props.clickable)
}

function rowAttributes(item, idx) {
  const custom = typeof props.rowClass === 'function' ? props.rowClass(item, idx) : props.rowClass
  if (!rowIsClickable(item, idx)) return { class: custom }
  function activate() {
    emit('rowClick', item, idx)
  }
  return {
    class: [custom, 'table-row-click', { 'data-table-card--clickable': useCards.value }],
    role: useCards.value ? 'button' : undefined,
    tabindex: 0,
    onClick: activate,
    onKeydown(event) {
      // Клавиатурные события вложенных кнопок и полей обрабатывают сами элементы.
      if (event.target !== event.currentTarget || !['Enter', ' '].includes(event.key)) return
      event.preventDefault()
      if (!event.repeat) activate()
    },
  }
}

function handlePageChange(page) {
  emit('update:currentPage', page)
  emit('pageChange', page)
}

// Пагинация
const useServerPagination = computed(
  () => props.hasNextPage !== null && props.hasPreviousPage !== null,
)

const hasKnownTotal = computed(
  () => props.totalItems !== null && props.totalItems >= 0,
)

const useSimpleServerPagination = computed(
  () => useServerPagination.value && !hasKnownTotal.value,
)

const totalItemsCount = computed(() => {
  if (props.totalItems !== null) {
    return props.totalItems
  }
  return props.items.length
})

const totalColumnCount = computed(() => {
  return visibleColumns.value.length + (props.showNumberColumn ? 1 : 0)
})

const totalPages = computed(() => {
  return Math.max(1, Math.ceil(totalItemsCount.value / props.itemsPerPage) || 1)
})

const paginationVariant = computed(() => {
  if (useSimpleServerPagination.value) {
    return 'simple'
  }
  // На узком экране полный блок страниц слишком плотный
  if (!isSmUp.value) {
    return 'simple'
  }
  return 'full'
})

const paginationTotalItems = computed(() =>
  useSimpleServerPagination.value ? null : totalItemsCount.value,
)

const paginationHasNext = computed(() =>
  useSimpleServerPagination.value ? props.hasNextPage : null,
)

const paginationHasPrevious = computed(() =>
  useSimpleServerPagination.value ? props.hasPreviousPage : null,
)

const useGroups = computed(() => Array.isArray(props.groups))

const displayGroups = computed(() => {
  if (!useGroups.value) return []
  return (props.groups || []).map((group, index) => ({
    key: group?.key ?? index,
    label: group?.label || t('components.dataTable.groupDefault'),
    items: Array.isArray(group?.items) ? group.items : [],
    meta: group?.meta ?? null,
  }))
})

const displayItems = computed(() => {
  if (useGroups.value) {
    return displayGroups.value.flatMap((group) => group.items)
  }
  if (!props.enablePagination) {
    return props.items
  }
  if (props.totalItems !== null || useServerPagination.value) {
    return props.items
  }
  const start = (props.currentPage - 1) * props.itemsPerPage
  const end = start + props.itemsPerPage
  return props.items.slice(start, end)
})

const hasRows = computed(() => displayItems.value.length > 0)
const showPagination = computed(() => props.enablePagination && !useGroups.value)

// Индекс слота сквозной, индекс в getItemKey локален для группы.
const rowBlocks = computed(() => {
  let index = 0
  function block(group, items) {
    const rows = items.map((item, localIndex) => {
      const idx = index++
      const key = props.getItemKey(item, localIndex)
      return { item, idx, key, attrs: rowAttributes(item, idx) }
    })
    return { group, rows }
  }
  return useGroups.value
    ? displayGroups.value.map(group => block(group, group.items))
    : [block(null, displayItems.value)]
})

const displayNumberOffset = computed(() => {
  // При enablePagination смещение уже из currentPage — numberOffset не добавляем
  // (иначе серверные списки, передающие оба, получают удвоенные №).
  if (props.enablePagination) {
    return (props.currentPage - 1) * props.itemsPerPage
  }
  return props.numberOffset
})
</script>

<style lang="scss" scoped>
.data-table__number {
  width: 50px;
}

.data-table-header {
  background-color: var(--color-secondary-background);
}

.data-table-header--sortable {
  white-space: nowrap;
}

.data-table-sort {
  display: inline-flex;
  align-items: center;
  gap: 0.25rem;
  max-width: 100%;
  margin: 0;
  padding: 0;
  border: 0;
  background: transparent;
  color: inherit;
  font: inherit;
  font-weight: inherit;
  letter-spacing: inherit;
  text-transform: inherit;
  text-align: inherit;
  cursor: pointer;

  &:hover,
  &:focus-visible {
    color: var(--color-accent, var(--ui-text));
  }

  svg {
    flex-shrink: 0;
    opacity: 0.55;
  }

  &--active svg {
    opacity: 1;
  }
}

.data-table-sort--chip {
  padding: 0.25rem 0.6rem;
  border: 1px solid var(--color-border, var(--ui-border));
  border-radius: 999px;
  background: var(--color-primary-background, var(--ui-surface));
  color: var(--color-primary-text, var(--ui-text));
  font-size: 0.75rem;
  font-weight: 600;
  letter-spacing: 0.03em;
  text-transform: uppercase;

  &[aria-pressed='true'] {
    border-color: var(--color-accent, var(--ui-border));
    color: var(--color-accent, var(--ui-text));
  }
}

.data-table-cards__sort {
  display: flex;
  flex-wrap: wrap;
  gap: 0.5rem;
  align-items: center;
}

.data-table-group td {
  padding: 0.65rem 0.75rem;
  background: var(--ui-surface-2, var(--color-secondary-background));
  color: var(--ui-text, var(--color-primary-text));
  font-weight: 650;
  border-bottom: 1px solid var(--ui-border, var(--color-border));
}

.data-table-flat {
  display: contents;
}

.data-table-group-block {
  display: flex;
  flex-direction: column;
  gap: 0.75rem;
}

.data-table-group-title {
  padding: 0.15rem 0.1rem;
  font-weight: 650;
  color: var(--ui-text, var(--color-primary-text));
}

.table-row-click {
  cursor: pointer;

  &:focus-visible {
    outline: 2px solid var(--color-accent);
    outline-offset: -2px;
  }
  
  &:hover {
    background-color: var(--color-hover-background);
  }
}

.data-table .data-table-details-row > .data-table-details-cell {
  padding: 0;
  border-bottom-width: 0;
  --bs-table-bg-state: transparent;
}

.data-table .data-table-details-row--open > .data-table-details-cell {
  border-bottom-width: 1px;
}

.data-table-empty-cell {
  padding: 2.5rem 1rem;
  text-align: center;
  color: var(--color-secondary-text);
}

.data-table-cards {
  display: flex;
  flex-direction: column;
  gap: 0.75rem;
}

.data-table-cards__empty {
  padding: 2rem 1rem;
  text-align: center;
  color: var(--color-secondary-text);
  border: 1px solid var(--color-border);
  border-radius: 0.75rem;
  background: var(--color-primary-background);
}

.data-table-card {
  display: flex;
  flex-direction: column;
  gap: 0.625rem;
  padding: 0.875rem 1rem;
  border: 1px solid var(--color-border);
  border-radius: 0.75rem;
  background: var(--color-primary-background);

  &--clickable {
    cursor: pointer;

    &:hover {
      background: var(--color-hover-background);
    }
  }
}

.data-table-card__meta {
  font-size: 0.75rem;
}

.data-table-card__row {
  display: flex;
  flex-direction: column;
  gap: 0.2rem;
  min-width: 0;
}

.data-table-card__label {
  font-size: 0.6875rem;
  font-weight: 600;
  letter-spacing: 0.03em;
  text-transform: uppercase;
  color: var(--color-secondary-text);
}

.data-table-card__value {
  min-width: 0;
  font-size: 0.9375rem;
  color: var(--color-primary-text);
  word-break: break-word;
}

.data-table-card__actions {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: flex-end;
  gap: 0.35rem;
  padding-top: 0.35rem;
  border-top: 1px solid var(--color-border);

  :deep(.actions-cell) {
    display: flex;
    flex-wrap: wrap;
    justify-content: flex-end;
    gap: 0.35rem;
    width: 100%;
  }
}

@media (width < $ui-bp-md) {
  .table-responsive {
    font-size: 0.875rem;
  }
}
</style>
