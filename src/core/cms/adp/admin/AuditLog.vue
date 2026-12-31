<script setup>
import { ref, computed, onMounted, defineAsyncComponent } from 'vue'
import AdminPageTabs from './AdminPageTabs.vue'
import { useToast } from '@/js/utils/toast.js'
import { checkAccessToAdminPanel } from '@/core/cms/adp/admin/js/adminAccessApi.js'
import { accessDeniedState } from '@/js/accessDeniedState'
import SpinnerLoading from '@/components/SpinnerLoading.vue'
import { useAppI18n } from '@/i18n/useAppI18n.js'

const loadAudit = () => import('@/core/audit/components/AuditLogPanel.vue')
const loadClient = () => import('@/core/client_monitor/components/ClientMonitorPanel.vue')
const AuditLogPanel = defineAsyncComponent(loadAudit)
const ClientMonitorPanel = defineAsyncComponent(loadClient)

const { t } = useAppI18n()
const toast = useToast()

const isCheckingAccess = ref(true)
const hasAdminAccess = ref(false)

// Основной журнал — без отмен (они только на вкладке «Отмененные действия»).
const AUDIT_FIXED_FILTERS = Object.freeze({
  exclude_actions: 'undo.performed,theme.undone',
})

// Все отмены (новое undo.performed + старые theme.undone).
const UNDO_FIXED_FILTERS = Object.freeze({
  actions: 'undo.performed,theme.undone',
})

const tabs = computed(() => [
  { id: 'audit', label: t('admin.audit.tabAudit'), load: loadAudit },
  { id: 'client', label: t('admin.audit.tabClient'), load: loadClient },
  { id: 'undos', label: t('admin.audit.tabUndos'), load: loadAudit },
])

function queryForTab(tab) {
  return tab === 'audit' ? {} : { tab }
}

onMounted(async () => {
  // Пока идёт access-check — прогреваем чанк панели (иначе waterfall: check → chunk → API).
  const panelPrefetch = loadAudit()
  try {
    const accessData = await checkAccessToAdminPanel()
    if (!accessData.access_to_panel) {
      toast.error(t('admin.audit.noAdminAccess'))
      accessDeniedState.active = true
      accessDeniedState.title = t('admin.access.deniedTitle')
      accessDeniedState.message = t('admin.access.adminRequired')
      return
    }
    hasAdminAccess.value = true
    await panelPrefetch
  } catch (error) {
    logError('Аудит: ошибка проверки прав', error)
    accessDeniedState.active = true
    accessDeniedState.title = t('admin.access.deniedTitle')
    accessDeniedState.message = t('admin.audit.accessCheckFailed')
  } finally {
    isCheckingAccess.value = false
  }
})
</script>

<template>
  <div v-if="isCheckingAccess" class="d-flex justify-content-center align-items-center loading-container">
    <SpinnerLoading color="primary" />
  </div>

  <div v-else-if="hasAdminAccess" class="admin-page">
    <div class="page-header">
      <h1 class="page-title">{{ t('admin.audit.pageTitle') }}</h1>
      <p class="page-subtitle">{{ t('admin.audit.pageSubtitle') }}</p>
    </div>

    <AdminPageTabs v-slot="{ activeTab, panelAttrs }" :tabs="tabs" :label="t('admin.audit.pageTitle')" :query-for-tab="queryForTab">
      <div class="content-card" v-bind="panelAttrs">
        <ClientMonitorPanel v-if="activeTab === 'client'" />
        <AuditLogPanel
          v-else
          :key="activeTab"
          :search-input-id="activeTab === 'undos' ? 'audit-search-undos' : 'audit-search-admin'"
          :fixed-filters="activeTab === 'undos' ? UNDO_FIXED_FILTERS : AUDIT_FIXED_FILTERS"
          :sync-route-query="activeTab === 'audit'"
        />
      </div>
    </AdminPageTabs>
  </div>
</template>

<style scoped lang="scss">
@import './admin-page.scss';

.loading-container {
  min-height: min(400px, 50dvh);
}
</style>
