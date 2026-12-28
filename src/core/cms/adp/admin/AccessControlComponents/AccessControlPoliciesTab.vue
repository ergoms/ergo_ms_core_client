<script setup>
import { Loader2, RefreshCw } from '@lucide/vue'
import { useAppI18n } from '@/i18n/useAppI18n.js'
import PermissionTable from '@/core/cms/adp/admin/PermissionsComponents/PermissionTable.vue'
import { getPolicies, getRoles, getRoleGroups } from '@/core/cms/adp/admin/js/adminAccessApi.js'
import { useCmsPageCatalog } from '@/core/cms/adp/admin/js/useCmsPageCatalog.js'
import { useApiEndpointCatalog } from '@/core/cms/adp/admin/js/useApiEndpointCatalog.js'
import { notifyAccessChanged } from '@/core/cms/adp/admin/js/notifyAccessChanged.js'
import { handleApiError, useToast } from '@/js/utils/toast.js'
import { ref, computed, onMounted } from 'vue'

const { t } = useAppI18n()
const toast = useToast()

const {
  pages,
  moduleCatalog,
  modulePageGroups,
  isLoading: isCatalogLoading,
  isSyncing,
  loadCatalog,
  syncRoutes,
  getPageLabel,
  getPageTitle,
} = useCmsPageCatalog()

const {
  pages: apiPages,
  moduleCatalog: apiModuleCatalog,
  modulePageGroups: apiModulePageGroups,
  isLoading: isApiCatalogLoading,
  isSyncing: isApiSyncing,
  loadCatalog: loadApiCatalog,
  syncEndpoints: syncApiEndpoints,
  getEndpointLabel,
} = useApiEndpointCatalog()

const isCatalogSyncing = computed(() => isSyncing.value || isApiSyncing.value)

const rows = ref(null)
const roles = ref([])
const roleGroups = ref([])
const isLoading = ref(false)

const resolveResourceLabel = (path) => {
  const endpointLabel = getEndpointLabel(path)
  if (endpointLabel && endpointLabel !== path) {
    return endpointLabel
  }
  return getPageLabel(path)
}

const resolveResourceTitle = (path) => {
  const pageTitle = getPageTitle(path)
  if (pageTitle) {
    return pageTitle
  }
  const endpoint = apiPages.value.find((item) => item.path === path)
  return (endpoint?.title || endpoint?.name || '').trim()
}

const loadPolicies = async () => {
  rows.value = await getPolicies()
}

const updatePermissions = async () => {
  try {
    isLoading.value = true
    await loadPolicies()
  } catch (error) {
    await handleApiError(error, t('admin.policies.loadFailed'))
  } finally {
    isLoading.value = false
  }
}

const loadRefs = async () => {
  const [nextRoles, nextGroups] = await Promise.all([getRoles(), getRoleGroups()])
  roles.value = nextRoles
  roleGroups.value = nextGroups
}

const handleSyncCatalog = async () => {
  if (isCatalogSyncing.value || isCatalogLoading.value || isApiCatalogLoading.value) {
    return
  }

  const [routesOk, endpointsOk] = await Promise.all([
    syncRoutes({ silent: true }),
    syncApiEndpoints({ silent: true }),
  ])

  if (routesOk || endpointsOk) {
    notifyAccessChanged()
    await updatePermissions()
  }

  if (routesOk && endpointsOk) {
    toast.success(t('admin.policies.catalogSyncSuccess'))
    return
  }

  toast.error(t('admin.policies.catalogSyncError'))
}

onMounted(async () => {
  try {
    isLoading.value = true
    await Promise.all([loadRefs(), loadCatalog(), loadApiCatalog(), loadPolicies()])
  } catch (error) {
    await handleApiError(error, t('admin.policies.loadFailed'))
  } finally {
    isLoading.value = false
  }
})

const catalog = computed(() => ({
  roles: roles.value,
  roleGroups: roleGroups.value,
  url: { pages: pages.value, modulePageGroups: modulePageGroups.value, moduleCatalog: moduleCatalog.value },
  api: { pages: apiPages.value, modulePageGroups: apiModulePageGroups.value, moduleCatalog: apiModuleCatalog.value },
}))
</script>

<template>
  <div class="d-flex flex-column gap-3">
    <div class="d-flex flex-column flex-md-row justify-content-between align-items-md-start gap-2">
      <p class="access-control-tab-desc mb-0">
        {{ t('admin.access.policiesTabHint1') }}
        {{ t('admin.access.policiesTabHint2') }}
        {{ t('admin.access.policiesTabHintApi') }}
      </p>
      <div class="access-control-sync-actions flex-shrink-0">
        <button
          type="button"
          class="ui-btn ui-btn--secondary"
          :disabled="isCatalogSyncing || isCatalogLoading || isApiCatalogLoading"
          @click="handleSyncCatalog"
        >
          <Loader2
            v-if="isCatalogSyncing"
            :size="16"
            class="access-control-sync-spinner"
            aria-hidden="true"
          />
          <RefreshCw v-else :size="16" aria-hidden="true" />
          <span>{{ isCatalogSyncing ? t('admin.access.syncing') : t('admin.access.syncCatalog') }}</span>
        </button>
      </div>
    </div>

    <PermissionTable
      :rows="rows"
      :catalog="catalog"
      :loading="isLoading || isCatalogLoading || isApiCatalogLoading"
      :get-page-label="resolveResourceLabel"
      :get-page-title="resolveResourceTitle"
      @update-permissions="updatePermissions"
    />
  </div>
</template>

<style scoped lang="scss">
.access-control-tab-desc {
  font-size: 0.875rem;
  color: var(--color-secondary-text);
}

.access-control-sync-actions {
  display: flex;
  flex-wrap: wrap;
  gap: 0.5rem;
  justify-content: flex-end;
}

.access-control-sync-spinner {
  animation: access-control-spin 0.75s linear infinite;
}

@keyframes access-control-spin {
  to {
    transform: rotate(360deg);
  }
}
</style>
