<script setup>
import { onMounted, computed, defineAsyncComponent } from 'vue'
import { Eye, AlertTriangle } from '@lucide/vue'
import { formatDateTime } from '@/js/utils/timeUtils.js'
import DataTable from '@/components/DataTable.vue'
import LoadingContentArea from '@/components/LoadingContentArea.vue'
import IconActionButton from '@/components/IconActionButton.vue'
import LogToolbar from '@/components/LogToolbar.vue'
import AuditActorCell from '@/core/cms/adp/admin/AuditLogComponents/AuditActorCell.vue'
import {
  useClientMonitor,
  getClientMonitorColumns,
} from '@/core/client_monitor/composables/useClientMonitor.js'
import { useAppI18n } from '@/i18n/useAppI18n.js'

const { t } = useAppI18n()

const ClientMonitorSessionModal = defineAsyncComponent(() =>
  import('@/core/client_monitor/components/ClientMonitorSessionModal.vue'),
)

const {
  isLoading,
  isRefreshing,
  sessions,
  totalSessions,
  pageSize,
  searchQuery,
  currentPage,
  monitorFilters,
  monitorFilterFields,
  monitorFiltersTooltip,
  selectedSession,
  showDetailsModal,
  events,
  intervals,
  eventsLoading,
  eventsPage,
  eventsTotal,
  eventsHasNext,
  eventsPageSize,
  getItemKey,
  initialize,
  openSession,
  closeSession,
  handleEventsPageChange,
  copyDebugPack,
  refreshSessions,
  handleSearchQuery,
  handlePageChange,
} = useClientMonitor()

const columns = computed(() => getClientMonitorColumns())

onMounted(() => {
  void initialize()
})
</script>

<template>
  <div class="client-monitor-panel">
    <LogToolbar
      v-model:filters="monitorFilters"
      search-id="client-monitor-search"
      :query="searchQuery"
      :placeholder="t('admin.clientMonitor.searchPlaceholder')"
      :filter-fields="monitorFilterFields"
      :filter-label="t('admin.clientMonitor.filters')"
      :filter-tooltip="monitorFiltersTooltip"
      :refresh-label="t('admin.clientMonitor.refresh')"
      :loading="isLoading"
      :refreshing="isRefreshing"
      @search="handleSearchQuery"
      @refresh="refreshSessions"
    />

    <LoadingContentArea :loading="isLoading">
      <DataTable
        :columns="columns"
        :items="sessions"
        :total-items="totalSessions"
        :enable-pagination="true"
        :current-page="currentPage"
        :items-per-page="pageSize"
        :get-item-key="getItemKey"
        :clickable="true"
        table-class="cm-data-table"
        :empty-text="t('admin.clientMonitor.empty')"
        @update:current-page="handlePageChange"
        @row-click="openSession"
      >
        <template #cell-last_event_at="{ item }">
          <span class="cm-time">{{ formatDateTime(item.last_event_at) }}</span>
        </template>
        <template #cell-user_label="{ item }">
          <AuditActorCell
            :actor-label="item.user_label"
            :actor-ref="item.user_public_id"
          />
        </template>
        <template #cell-has_errors="{ item }">
          <span v-if="item.has_errors" class="cm-badge cm-badge--error">
            <AlertTriangle :size="14" aria-hidden="true" />
            {{ t('admin.clientMonitor.withErrors') }}
          </span>
          <span v-else class="text-muted">—</span>
        </template>
        <template #cell-actions="{ item }">
          <div class="d-flex justify-content-end">
            <IconActionButton
              :icon="Eye"
              :icon-size="15"
              size="sm"
              :text="t('admin.clientMonitor.detailsShort')"
              @click="openSession(item)"
            />
          </div>
        </template>
      </DataTable>
    </LoadingContentArea>

    <ClientMonitorSessionModal
      v-if="showDetailsModal"
      :visible="showDetailsModal"
      :session="selectedSession"
      :events="events"
      :intervals="intervals"
      :events-loading="eventsLoading"
      :events-page="eventsPage"
      :events-total="eventsTotal"
      :events-has-next="eventsHasNext"
      :events-page-size="eventsPageSize"
      @close="closeSession"
      @copy-debug-pack="copyDebugPack"
      @update:events-page="handleEventsPageChange"
    />
  </div>
</template>

<style scoped lang="scss">
.client-monitor-panel {
  display: flex;
  flex-direction: column;
  gap: 1rem;
  min-width: 0;
}

.cm-time {
  white-space: nowrap;
  color: var(--color-secondary-text);
  font-size: 0.8125rem;
}

.cm-badge {
  display: inline-flex;
  align-items: center;
  gap: 0.25rem;
  font-size: 0.8rem;
  font-weight: 600;
}

.cm-badge--error {
  display: inline-flex;
  align-items: center;
  gap: 0.25rem;
  padding: 0.2rem 0.55rem;
  border-radius: 999px;
  font-size: 0.75rem;
  font-weight: 600;
  line-height: 1.2;
  white-space: nowrap;
  background: color-mix(in srgb, var(--bs-danger, #dc3545) 12%, transparent);
  color: var(--bs-danger, #dc3545);
}

:deep(.cm-data-table) {
  tr.table-row-click {
    cursor: pointer;
  }

  tr.table-row-click:hover {
    background-color: var(--color-hover-background);
  }
}
</style>
