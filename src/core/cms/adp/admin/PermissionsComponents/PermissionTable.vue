<script setup>
import { computed, defineAsyncComponent, watch } from 'vue'
import { useListSearch } from '@/composables/useListSearch.js'
import { useAppI18n } from '@/i18n/useAppI18n.js'
import { matchSearchQuery } from '@/js/utils/searchQuery.js'
import { getPolicyActionOptions, getPolicyTypeOptions } from '@/core/cms/js/adminSelectOptions.js'
import AccessList from '@/core/cms/adp/admin/AccessControlComponents/AccessList.vue'
import { deletePolicy } from '@/core/cms/adp/admin/js/adminAccessApi.js'

const PolicyEditor = defineAsyncComponent(() => import('@/core/cms/adp/admin/PermissionsComponents/PolicyEditor.vue'))
const props = defineProps({
  rows: { type: Array, default: null },
  loading: Boolean,
  catalog: { type: Object, required: true },
  getPageLabel: { type: Function, required: true },
  getPageTitle: { type: Function, required: true },
})
const emit = defineEmits(['updatePermissions'])
const { t } = useAppI18n()
const { searchQuery, currentPage, handleSearchQuery, goToPage } = useListSearch({}, { preserveKeys: ['tab'] })
const pageSize = 30

const actions = computed(() => getPolicyActionOptions())
const types = computed(() => getPolicyTypeOptions())
const actionLabel = row => actions.value.find(opt => opt.id === row.action)?.name || row.action
const typeLabel = row => types.value.find(opt => opt.id === row.policy_type)?.name || row.policy_type
const targetLabel = row => row.role_name || row.role_group_name || '—'

const columns = computed(() => [
  { key: 'name', label: t('admin.access.headers.name'), cellClass: 'fw-medium text-break' },
  { key: 'policy_type', label: t('admin.access.headers.type'), value: typeLabel, hideBelow: 'md' },
  { key: 'action', label: t('admin.access.headers.action') },
  { key: 'resource', label: t('admin.access.headers.resource'), cellClass: 'text-break' },
  { key: 'target', label: t('admin.access.headers.target'), value: targetLabel, cellClass: 'text-break' },
  {
    key: 'is_pattern',
    label: t('admin.access.headers.pattern'),
    value: row => row.is_pattern ? t('admin.policies.pattern') : t('admin.policies.exact'),
    hideBelow: 'lg',
  },
  { key: 'priority', label: t('admin.access.headers.priority'), hideBelow: 'lg' },
  { key: 'actions', label: t('admin.access.headers.actions'), headerClass: 'text-end' },
])

const filteredRows = computed(() => {
  const query = searchQuery.value.trim()
  const rows = props.rows ?? []
  if (!query) return rows
  return rows.filter(row => [
    row.name, props.getPageLabel(row.resource_path), row.resource_path,
    actionLabel(row), typeLabel(row), targetLabel(row),
  ].some(value => matchSearchQuery(value, query)))
})

watch([currentPage, filteredRows, () => props.loading], ([page, rows, loading]) => {
  if (loading || !props.rows) return
  const last = Math.max(1, Math.ceil(rows.length / pageSize))
  const valid = Math.min(last, Math.max(1, Math.floor(page)))
  if (valid !== page) goToPage(valid)
}, { immediate: true })
</script>

<template>
  <AccessList
    :form="PolicyEditor"
    :form-props="{ catalog }"
    :columns="columns"
    :rows="filteredRows"
    :loading="loading"
    :current-page="currentPage"
    :page-size="pageSize"
    :search="searchQuery"
    search-id="policies-search"
    :placeholder="t('admin.policies.searchPages')"
    :add-label="t('admin.policies.addPolicy')"
    :edit-label="t('admin.policies.edit')"
    :delete-label="t('admin.policies.delete')"
    :empty-text="t('admin.policies.emptyPolicies')"
    :remove="deletePolicy"
    @page="goToPage"
    @search="handleSearchQuery"
    @changed="emit('updatePermissions')"
  >
    <template #cell-action="{ item }">
      <span class="badge" :class="{
        'bg-success-subtle text-success': item.action === 'allow',
        'bg-danger-subtle text-danger': item.action === 'deny',
        'bg-secondary-subtle text-secondary': !['allow', 'deny'].includes(item.action),
      }">
        {{ actionLabel(item) }}
      </span>
    </template>
    <template #cell-resource="{ item }">
      <div class="fw-medium">{{ getPageTitle(item.resource_path) }}</div>
      <span class="font-monospace small text-muted">{{ item.resource_path }}</span>
    </template>
  </AccessList>
</template>
