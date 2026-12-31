<script setup>
import { Loader2, RefreshCw } from '@lucide/vue'
import { useAppI18n } from '@/i18n/useAppI18n.js'
import PermissionTable from '@/core/cms/adp/admin/PermissionsComponents/PermissionTable.vue'
import { getPolicies, getRoles, getRoleGroups } from '@/core/cms/adp/admin/js/adminAccessApi.js'
import { usePolicyCatalogs } from '@/core/cms/adp/admin/js/usePolicyCatalogs.js'
import { notifyAccessChanged } from '@/core/cms/adp/admin/js/notifyAccessChanged.js'
import { handleApiError, useToast } from '@/js/utils/toast.js'
import { ref, computed, onMounted } from 'vue'

const { t } = useAppI18n()
const toast = useToast()

const {
  urlCatalog, apiCatalog, isCatalogLoading, isCatalogSyncing,
  loadCatalogs, syncCatalogs, resolveResourceLabel, resolveResourceTitle,
} = usePolicyCatalogs()

const rows = ref(null)
const roles = ref([])
const roleGroups = ref([])
const isLoading = ref(false)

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

async function handleSyncCatalog() {
  if (isCatalogSyncing.value || isCatalogLoading.value) return
  const { changed, success } = await syncCatalogs()
  if (changed) {
    notifyAccessChanged()
    await updatePermissions()
  }
  if (success) {
    toast.success(t('admin.policies.catalogSyncSuccess'))
  } else {
    toast.error(t('admin.policies.catalogSyncError'))
  }
}

onMounted(async () => {
  try {
    isLoading.value = true
    await Promise.all([loadRefs(), loadCatalogs(), loadPolicies()])
  } catch (error) {
    await handleApiError(error, t('admin.policies.loadFailed'))
  } finally {
    isLoading.value = false
  }
})

const catalog = computed(() => ({
  roles: roles.value,
  roleGroups: roleGroups.value,
  url: urlCatalog.value,
  api: apiCatalog.value,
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
          :disabled="isCatalogSyncing || isCatalogLoading"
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
      :loading="isLoading || isCatalogLoading"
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
