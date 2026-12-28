<script setup>
import { computed, defineAsyncComponent } from 'vue'
import { useAppI18n } from '@/i18n/useAppI18n.js'
import { useServerSearchList } from '@/composables/useServerSearchList.js'
import { getRoles, getRoleGroups, deleteRole, deleteRoleGroup } from '@/core/cms/adp/admin/js/adminAccessApi.js'
import AccessList from '@/core/cms/adp/admin/AccessControlComponents/AccessList.vue'

const DirectoryForm = defineAsyncComponent(() => import('@/core/cms/adp/admin/AccessControlComponents/AccessDirectoryForm.vue'))
const props = defineProps({
  kind: { type: String, required: true, validator: value => ['roles', 'groups'].includes(value) },
})
const { t } = useAppI18n()
const isGroup = props.kind === 'groups'
const label = key => t(`admin.${props.kind}.${key}`)
const {
  rows, total, isLoading, searchQuery, currentPage, pageSize, handleSearchQuery, goToPage, load,
} = useServerSearchList({
  pageSize: 30,
  fetchItems: isGroup ? getRoleGroups : getRoles,
})

const columns = computed(() => [
  { key: 'name', label: label('headers.name'), cellClass: 'fw-medium text-break' },
  ...(isGroup ? [{
    key: 'parent_role_name',
    label: t('admin.groups.headers.parent'),
    value: row => row.parent_role_name || '—',
    cellClass: 'text-break',
  }] : []),
  {
    key: 'description',
    label: label('headers.description'),
    value: row => row.description || '—',
    hideBelow: 'md',
    cellClass: 'text-muted text-break',
  },
  { key: 'status', label: isGroup ? t('admin.groups.headers.active') : t('admin.roles.headers.system') },
  { key: 'actions', label: label('headers.actions'), headerClass: 'text-end' },
])
</script>

<template>
  <div class="admin-page">
    <div class="page-header">
      <h1 class="page-title">{{ label('title') }}</h1>
      <p class="page-subtitle">{{ label('subtitle') }}</p>
    </div>

    <AccessList
      :form="DirectoryForm"
      :form-props="{ kind }"
      :columns="columns"
      :rows="rows"
      :loading="isLoading"
      :total="total"
      :page-size="pageSize"
      :current-page="currentPage"
      :search="searchQuery"
      :search-id="`${kind}-search`"
      :placeholder="label('search')"
      :add-label="label('add')"
      :edit-label="label('editAria')"
      :delete-label="label('deleteAria')"
      :empty-text="label('empty')"
      :remove="isGroup ? deleteRoleGroup : deleteRole"
      :can-delete="row => isGroup || !row.is_system"
      @page="goToPage"
      @search="handleSearchQuery"
      @changed="load"
    >
      <template #cell-status="{ item }">
        <span v-if="isGroup" class="badge" :class="item.is_active ? 'bg-success-subtle text-success' : 'bg-secondary-subtle text-secondary'">
          {{ item.is_active ? t('admin.groups.active') : t('admin.groups.inactive') }}
        </span>
        <span v-else class="badge" :class="item.is_system ? 'bg-primary-subtle text-primary' : 'bg-secondary-subtle text-secondary'">
          {{ item.is_system ? t('admin.roles.system') : t('admin.roles.custom') }}
        </span>
      </template>
    </AccessList>
  </div>
</template>

<style scoped lang="scss">
@import '../admin-page.scss';
</style>
