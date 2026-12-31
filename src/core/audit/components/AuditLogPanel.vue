<script setup>
import { onMounted, computed, watch, defineAsyncComponent } from 'vue'
import { Download, Eye } from '@lucide/vue'
import { formatDateTime } from '@/js/utils/timeUtils.js'
import DataTable from '@/components/DataTable.vue'
import LoadingContentArea from '@/components/LoadingContentArea.vue'
import IconActionButton from '@/components/IconActionButton.vue'
import LogToolbar from '@/components/LogToolbar.vue'
import HoverTooltip from '@/components/HoverTooltip.vue'
import LucideIcon from '@/components/LucideIcon.vue'
import AuditActorCell from '@/core/cms/adp/admin/AuditLogComponents/AuditActorCell.vue'
import {
  useAuditLog,
  getAuditColumns,
} from '@/core/audit/composables/useAuditLog.js'
import { useAppI18n } from '@/i18n/useAppI18n.js'

const { t } = useAppI18n()

const AuditEventDetailsModal = defineAsyncComponent(() =>
  import('@/core/cms/adp/admin/AuditLogComponents/AuditEventDetailsModal.vue'),
)

const props = defineProps({
  scopeParams: {
    type: Object,
    default: null,
  },
  /** Жёсткие фильтры: include { actions }, exclude { exclude_actions } */
  fixedFilters: {
    type: Object,
    default: null,
  },
  syncRouteQuery: {
    type: Boolean,
    default: true,
  },
  searchInputId: {
    type: String,
    default: 'audit-search',
  },
  embedded: {
    type: Boolean,
    default: false,
  },
})

const scopeParamsForLog = computed(() => {
  const raw = props.scopeParams
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return null
  return raw
})

const fixedFiltersForLog = computed(() => {
  const raw = props.fixedFilters
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return null
  return raw
})

const {
  isLoading,
  isRefreshing,
  events,
  totalEvents,
  rowsPerPage,
  searchQuery,
  currentPage,
  auditFilters,
  auditFilterFields,
  auditFiltersTooltip,
  selectedEvent,
  showDetailsModal,
  severityMeta,
  hasDetails,
  ipLocationTooltip,
  hasIpLocationTooltip,
  getItemKey,
  initialize,
  openDetails,
  refreshEvents,
  handleSearchQuery,
  handlePageChange,
  closeDetails,
  exportCsv,
} = useAuditLog({
  scopeParams: scopeParamsForLog,
  fixedFilters: fixedFiltersForLog,
  syncRouteQuery: props.syncRouteQuery,
})

onMounted(() => {
  initialize()
})

watch(scopeParamsForLog, (next, prev) => {
  if (next == null && prev == null) return
  initialize()
}, { deep: true })

const displayColumns = computed(() => {
  const columns = getAuditColumns()
  return props.embedded
    ? columns.filter((column) => !['ip_address', 'actions'].includes(column.key))
    : columns
})
</script>

<template>
  <div class="audit-log-panel" :class="{ 'audit-log-panel--embedded': embedded }">
    <LogToolbar
      v-model:filters="auditFilters"
      :search-id="searchInputId"
      :query="searchQuery"
      :placeholder="t('admin.audit.searchPlaceholder')"
      :filter-fields="auditFilterFields"
      :filter-label="t('admin.audit.filters')"
      :filter-tooltip="auditFiltersTooltip"
      :refresh-label="t('admin.audit.refresh')"
      :loading="isLoading"
      :refreshing="isRefreshing"
      @search="handleSearchQuery"
      @refresh="refreshEvents"
    >
      <IconActionButton :icon="Download" :icon-size="20" :text="t('admin.audit.exportCsv')" @click="exportCsv" />
    </LogToolbar>

    <LoadingContentArea :loading="isLoading">
      <DataTable
        :items="events"
        :columns="displayColumns"
        :show-number-column="false"
        :items-per-page="rowsPerPage"
        :current-page="currentPage"
        :total-items="totalEvents"
        :get-item-key="getItemKey"
        :enable-pagination="true"
        :clickable="embedded"
        table-class="audit-data-table"
        :empty-text="t('admin.audit.empty')"
        @update:current-page="handlePageChange"
        @row-click="openDetails"
      >
        <template #cell-created_at="{ item }">
          <span class="audit-time">{{ formatDateTime(item.created_at) }}</span>
        </template>

        <template #cell-action="{ item }">
          <div class="audit-action">
            <LucideIcon :name="item.icon || 'Activity'" :size="18" icon-class="audit-action__icon" />
            <div class="audit-action__text">
              <span class="audit-action__label">{{ item.action_label }}</span>
              <small class="audit-action__module">{{ item.module_label }}</small>
            </div>
          </div>
        </template>

        <template #cell-actor_label="{ item }">
          <AuditActorCell
            :actor-label="item.actor_label"
            :actor-ref="item.actor_ref"
            :actor-first-name="item.actor_first_name"
            :actor-last-name="item.actor_last_name"
            :actor-middle-name="item.actor_middle_name"
          />
        </template>

        <template #cell-entity_label="{ item }">
          <span class="audit-entity-label">{{ item.entity_label || '—' }}</span>
        </template>

        <template #cell-severity="{ item }">
          <span class="audit-severity" :class="severityMeta(item.severity).cls">
            {{ severityMeta(item.severity).label }}
          </span>
        </template>

        <template #cell-ip_address="{ item }">
          <HoverTooltip :text="ipLocationTooltip(item)" wrap>
            <span
              class="text-muted audit-ip"
              :class="{ 'audit-ip--has-location': hasIpLocationTooltip(item) }"
            >
              {{ item.ip_address || '—' }}
            </span>
          </HoverTooltip>
        </template>

        <template #cell-actions="{ item }">
          <div class="d-flex justify-content-end">
            <IconActionButton
              v-if="hasDetails(item)"
              :icon="Eye"
              :icon-size="15"
              size="sm"
              :text="t('admin.audit.detailsShort')"
              @click="openDetails(item)"
            />
          </div>
        </template>
      </DataTable>
    </LoadingContentArea>

    <AuditEventDetailsModal
      v-if="showDetailsModal"
      :visible="showDetailsModal"
      :event="selectedEvent"
      @close="closeDetails"
    />
  </div>
</template>

<style scoped lang="scss">
.audit-log-panel {
  display: flex;
  flex-direction: column;
  gap: 1rem;
  min-width: 0;
}

.audit-log-panel--embedded {
  gap: 0;
}

.audit-log-panel--embedded .log-toolbar {
  margin-bottom: 24px;
}

.audit-log-panel--embedded {
  :deep(.audit-data-table) {
    margin-bottom: 0;
    font-size: 0.875rem;
  }

  :deep(.data-table-header th) {
    font-size: 0.8125rem;
    font-weight: 600;
    white-space: nowrap;
  }

  :deep(.data-table-empty-cell) {
    padding: 1.5rem 1rem;
  }

  :deep(tr.table-row-click) {
    cursor: pointer;
  }

  :deep(tr.table-row-click:hover) {
    background-color: var(--color-hover-background);
  }
}

.audit-time {
  white-space: nowrap;
  color: var(--color-secondary-text);
  font-size: 0.8125rem;
}

.audit-entity-label {
  display: inline-block;
  max-width: 10rem;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
  vertical-align: bottom;
}

.audit-ip--has-location {
  cursor: help;
  text-decoration: underline dotted;
  text-underline-offset: 2px;
}

.audit-action {
  display: flex;
  align-items: center;
  gap: 0.5rem;
  min-width: 0;

  &__icon {
    flex-shrink: 0;
    color: var(--color-accent);
  }

  &__text {
    display: flex;
    flex-direction: column;
    min-width: 0;
    gap: 1px;
  }

  &__label {
    font-weight: 500;
    color: var(--color-primary-text);
    line-height: 1.3;
    font-size: 0.875rem;
  }

  &__module {
    color: var(--color-secondary-text);
    font-size: 0.75rem;
    line-height: 1.2;
  }
}

.audit-severity {
  display: inline-flex;
  align-items: center;
  padding: 0.2rem 0.55rem;
  border-radius: 999px;
  font-size: 0.75rem;
  font-weight: 600;
  line-height: 1.2;
  white-space: nowrap;

  &--info {
    background: color-mix(in srgb, var(--color-accent, #0d6efd) 14%, transparent);
    color: var(--color-accent, #0d6efd);
  }

  &--security {
    background: color-mix(in srgb, var(--bs-warning, #ffc107) 18%, transparent);
    color: var(--bs-warning-text-emphasis, #997404);
  }

  &--critical {
    background: color-mix(in srgb, var(--bs-danger, #dc3545) 12%, transparent);
    color: var(--bs-danger, #dc3545);
  }
}
</style>
