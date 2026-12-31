<script setup>
import { computed, defineAsyncComponent } from 'vue'
import AdminPageTabs from './AdminPageTabs.vue'
import { useAppI18n } from '@/i18n/useAppI18n.js'

const loadPolicies = () => import('@/core/cms/adp/admin/AccessControlComponents/AccessControlPoliciesTab.vue')
const loadModules = () => import('@/core/cms/adp/admin/AccessControlComponents/AccessControlModulePermissionsTab.vue')
const AccessControlPoliciesTab = defineAsyncComponent(loadPolicies)
const AccessControlModulePermissionsTab = defineAsyncComponent(loadModules)

const { t } = useAppI18n()
const tabs = computed(() => [
  { id: 'policies', label: t('admin.access.tabPolicies'), load: loadPolicies },
  { id: 'modules', label: t('admin.access.tabModules'), load: loadModules },
])

function queryForTab(tab, current) {
  const query = { ...current, tab }
  delete query.q
  delete query.page
  delete query.group
  return query
}
</script>

<template>
  <div class="access-control admin-page">
    <div class="page-header">
      <h2 class="page-title">{{ t('routes.accessControl') }}</h2>
      <p class="page-subtitle">
        {{ t('admin.access.subtitle') }}
      </p>
    </div>

    <AdminPageTabs v-slot="{ activeTab, panelAttrs }" :tabs="tabs" :label="t('routes.accessControl')" :query-for-tab="queryForTab">
      <div class="access-control__panel" v-bind="panelAttrs">
        <AccessControlPoliciesTab v-if="activeTab === 'policies'" />
        <AccessControlModulePermissionsTab v-else-if="activeTab === 'modules'" />
      </div>
    </AdminPageTabs>
  </div>
</template>

<style scoped lang="scss">
@import './admin-page.scss';
</style>
