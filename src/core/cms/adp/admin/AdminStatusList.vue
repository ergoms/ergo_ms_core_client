<script setup>
import { computed } from 'vue'
import Breadcrumbs from '@/components/Breadcrumbs.vue'
import DataTable from '@/components/DataTable.vue'
import HoverTooltip from '@/components/HoverTooltip.vue'
import LoadingContentArea from '@/components/LoadingContentArea.vue'
import SearchInput from '@/components/SearchInput.vue'
import SelectBox from '@/components/SelectBox.vue'
import SpinnerLoading from '@/components/SpinnerLoading.vue'
import { useAppI18n } from '@/i18n/useAppI18n.js'
import { formatDateTime } from '@/js/utils/timeUtils.js'

const props = defineProps({
  list: { type: Object, required: true },
  idPrefix: { type: String, required: true },
  title: { type: String, required: true },
  subtitle: { type: String, required: true },
  breadcrumb: { type: String, default: '' },
  summary: { type: Array, required: true },
  statuses: { type: Array, required: true },
  columns: { type: Array, required: true },
  searchPlaceholder: { type: String, required: true },
  statusTooltip: { type: String, required: true },
  emptyText: { type: String, required: true },
  notFoundText: { type: String, required: true },
})

const { t } = useAppI18n()
const {
  hasAdminAccess, isCheckingAccess, rows, totalItems, rowsPerPage, isLoading,
  searchQuery, currentPage, statusFilter, handleSearchQuery, goToPage,
} = props.list

const breadcrumbItems = computed(() => [
  { label: t('admin.users.breadcrumb'), to: { name: 'UsersPanel' } },
  { label: props.breadcrumb || props.title },
])
const statusLabels = computed(() => Object.fromEntries(props.statuses.map(item => [item.id, item.label || item.name])))
const tableEmptyText = computed(() => searchQuery.value.trim() || statusFilter.value !== 'all'
  ? props.notFoundText : props.emptyText)
const getItemKey = item => item.id
</script>

<template>
  <div v-if="isCheckingAccess" class="d-flex justify-content-center align-items-center loading-container">
    <SpinnerLoading color="primary" />
  </div>
  <div v-else-if="hasAdminAccess" class="admin-page">
    <div class="page-header">
      <h1 class="page-title">{{ title }}</h1>
      <p class="page-subtitle">{{ subtitle }}</p>
    </div>

    <div class="status-list-shell">
      <Breadcrumbs :items="breadcrumbItems" class="status-list-breadcrumbs" />
      <div class="content-card">
        <div class="status-list-stats">
          <span v-for="stat in summary" :key="stat.label" class="status-list-stat">
            {{ stat.label }} <strong>{{ stat.value }}</strong>
          </span>
        </div>
        <slot name="notice" />

        <div class="table-header status-list-toolbar">
          <div class="filters-wrapper">
            <SearchInput
              :id="idPrefix + '-search'"
              :model-value="searchQuery"
              layout="fixed"
              :placeholder="searchPlaceholder"
              :show-icon="true"
              background="primary"
              focus-border="primary"
              @update:model-value="handleSearchQuery"
            />
            <div class="status-filter">
              <HoverTooltip :text="statusTooltip">
                <SelectBox
                  :id="idPrefix + '-status'"
                  v-model="statusFilter"
                  :options="statuses"
                  value-key="id"
                  label-key="name"
                  :include-all-option="false"
                  :aria-label="statusTooltip"
                />
              </HoverTooltip>
            </div>
          </div>
          <div v-if="$slots.actions" class="actions-wrapper"><slot name="actions" /></div>
        </div>

        <LoadingContentArea :loading="isLoading">
          <DataTable
            :items="rows"
            :columns="columns"
            :items-per-page="rowsPerPage"
            :current-page="currentPage"
            :total-items="totalItems"
            :empty-text="tableEmptyText"
            :get-item-key="getItemKey"
            enable-pagination
            @update:current-page="goToPage"
          >
            <template #cell-created_at="{ item }">
              {{ item.created_at ? formatDateTime(item.created_at) : '—' }}
            </template>
            <template #cell-status="{ item }">
              <div class="d-flex flex-column align-items-center gap-1">
                <span class="status-list-status" :class="'status-list-status--' + item.status">
                  {{ statusLabels[item.status] || item.status }}
                </span>
                <slot name="status-detail" :item="item" />
              </div>
            </template>
            <template v-for="name in Object.keys($slots).filter(key => key.startsWith('cell-'))" #[name]="cell">
              <slot :name="name" v-bind="cell" />
            </template>
          </DataTable>
        </LoadingContentArea>
        <slot name="dialogs" />
      </div>
    </div>
  </div>
</template>

<style scoped lang="scss">
@import './admin-page.scss';

.loading-container {
  min-height: min(400px, 50dvh);
}

.status-list-shell {
  display: flex;
  flex-direction: column;
  gap: 0.375rem;
}

:deep(.status-list-breadcrumbs) {
  margin-bottom: 0;
}

.status-list-stats {
  display: flex;
  flex-wrap: wrap;
  gap: 0.5rem 0.75rem;
}

.status-list-stat {
  display: inline-flex;
  align-items: center;
  gap: 0.25rem;
  padding: 0.25rem 0.625rem;
  border: 1px solid var(--color-border);
  border-radius: 999px;
  font-size: 0.8125rem;
  color: var(--color-secondary-text);
  background: var(--color-secondary-background);

  strong {
    color: var(--color-primary-text);
    font-weight: 600;
  }
}

.status-list-toolbar {
  display: grid;
  grid-template-columns: minmax(0, 1fr) auto;
  align-items: end;
  gap: 0.75rem;

  .filters-wrapper {
    display: grid;
    align-items: end;
    grid-template-columns: minmax(0, 1fr) 220px;
    gap: 0.75rem;
    min-width: 0;
  }

  .actions-wrapper {
    flex-shrink: 0;

    :deep(.hover-tooltip) {
      flex: 0 0 auto;
    }
  }

  @media (width < $ui-bp-md) {
    grid-template-columns: 1fr;

    .filters-wrapper {
      grid-template-columns: 1fr;
    }

    .actions-wrapper {
      width: 100%;
      justify-content: flex-start;
    }
  }
}

.status-filter {
  width: 220px;
  max-width: 220px;
  box-sizing: border-box;

  @media (width < $ui-bp-md) {
    width: 100%;
    max-width: none;
  }

  :deep(.hover-tooltip) {
    display: contents;
  }

  :deep(.select-box),
  :deep(.dropdown) {
    width: 100%;
    max-width: 100%;
    box-sizing: border-box;
  }

  :deep(.select-trigger) {
    display: flex;
    width: 100%;
    max-width: 100%;
    min-height: 38px;
    box-sizing: border-box;
  }
}

.status-list-status {
  display: inline-flex;
  align-items: center;
  padding: 0.2rem 0.55rem;
  border-radius: 999px;
  font-size: 0.75rem;
  font-weight: 600;
  line-height: 1.2;

  &--pending {
    background: color-mix(in srgb, var(--color-accent) 14%, transparent);
    color: var(--color-accent);
  }

  &--approved,
  &--used {
    background: color-mix(in srgb, var(--bs-success) 14%, transparent);
    color: var(--bs-success);
  }

  &--expired {
    background: var(--color-secondary-background);
    color: var(--color-secondary-text);
  }

  &--rejected,
  &--revoked {
    background: color-mix(in srgb, var(--bs-danger) 12%, transparent);
    color: var(--bs-danger);
  }
}
</style>
