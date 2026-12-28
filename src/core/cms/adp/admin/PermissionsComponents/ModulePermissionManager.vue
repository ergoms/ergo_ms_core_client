<script setup>
import { computed, defineAsyncComponent } from 'vue'
import { useAppI18n } from '@/i18n/useAppI18n.js'
import { useServerSearchList } from '@/composables/useServerSearchList.js'
import { handleApiError } from '@/js/utils/toast.js'
import SelectBox from '@/components/SelectBox.vue'
import { getModulePermissions, deleteModulePermission } from '@/core/cms/adp/admin/js/adminAccessApi.js'
import { mapRoleGroupSelectOptions } from '@/core/cms/js/adminSelectOptions.js'
import AccessList from '@/core/cms/adp/admin/AccessControlComponents/AccessList.vue'

const PermissionForm = defineAsyncComponent(() =>
  import('@/core/cms/adp/admin/PermissionsComponents/ModulePermissionForm.vue'),
)
const props = defineProps({
  roleGroups: { type: Array, required: true },
})
const { t } = useAppI18n()
const roleGroupOptions = computed(() => mapRoleGroupSelectOptions(props.roleGroups))
const {
  rows, total, pageSize, isLoading, state, patchState, searchQuery, currentPage, handleSearchQuery, goToPage, load,
} = useServerSearchList({
  pageSize: 30,
  extraSchema: { group: { default: null, type: 'number' } },
  routeOptions: { preserveKeys: ['tab'] },
  fetchItems: params => getModulePermissions(state.value.group, params),
  mapRows: items => items.map(item => ({
    ...item,
    name: [item.module_name, item.permission_name, item.role_group_name].join(' / '),
  })),
  onError: error => handleApiError(error, t('admin.modulePermissions.loadError')),
})

const columns = computed(() => [
  { key: 'module_name', label: t('admin.modulePermissions.headersModule'), cellClass: 'fw-medium text-break' },
  { key: 'permission_key', label: t('admin.modulePermissions.headersKey'), cellClass: 'font-monospace text-break' },
  { key: 'permission_name', label: t('admin.modulePermissions.headersName'), cellClass: 'text-break' },
  { key: 'role_group_name', label: t('admin.modulePermissions.headersGroup'), cellClass: 'text-break' },
  {
    key: 'description',
    label: t('admin.modulePermissions.headersDesc'),
    value: row => row.description || '—',
    cellClass: 'text-muted text-break',
    hideBelow: 'lg',
  },
  { key: 'is_granted', label: t('admin.modulePermissions.headersStatus') },
  { key: 'actions', label: t('admin.access.headers.actions'), headerClass: 'text-end' },
])
</script>

<template>
  <AccessList
    :form="PermissionForm"
    :form-props="{ groups: roleGroupOptions, defaultGroup: state.group }"
    :columns="columns"
    :rows="rows"
    :loading="isLoading"
    :total="total"
    :page-size="pageSize"
    :current-page="currentPage"
    :search="searchQuery"
    search-id="module-permissions-search"
    :placeholder="t('admin.modulePermissions.search')"
    :add-label="t('admin.modulePermissions.add')"
    :edit-label="t('admin.modulePermissions.edit')"
    :delete-label="t('admin.modulePermissions.delete')"
    :empty-text="t('admin.modulePermissions.empty')"
    :remove="deleteModulePermission"
    @page="goToPage"
    @search="handleSearchQuery"
    @changed="load"
  >
    <template #filters>
      <SelectBox
        id="module-permissions-group"
        :model-value="state.group"
        :options="roleGroupOptions"
        :aria-label="t('admin.modulePermissions.group')"
        value-key="id"
        label-key="name"
        :all-label="t('admin.modulePermissions.allGroups')"
        cast-to-number
        searchable
        @update:model-value="patchState({ group: $event || null }, { immediate: true })"
      />
    </template>
    <template #cell-is_granted="{ item }">
      <span class="badge" :class="item.is_granted ? 'bg-success-subtle text-success' : 'bg-danger-subtle text-danger'">
        {{ item.is_granted ? t('admin.modulePermissions.granted') : t('admin.modulePermissions.denied') }}
      </span>
    </template>
  </AccessList>
</template>
