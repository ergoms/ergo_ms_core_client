<script setup>
import { computed } from 'vue'
import { Bell, BellOff, CheckCheck, FilterX, RefreshCw, Settings } from '@lucide/vue'
import IconActionButton from '@/components/IconActionButton.vue'
import LoadingContentArea from '@/components/LoadingContentArea.vue'
import Pagination from '@/components/Pagination.vue'
import NotificationFilters from '@/core/notifications/components/NotificationFilters.vue'
import NotificationGroup from '@/core/notifications/components/NotificationGroup.vue'
import NotificationItem from '@/core/notifications/components/NotificationItem.vue'
import { groupNotificationsByDate } from '@/core/notifications/js/groupByDate.js'
import { useNotificationActions } from '@/core/notifications/js/useNotificationActions.js'
import { useNotificationHistory } from '@/core/notifications/js/useNotificationHistory.js'
import { useNotificationsInbox } from '@/core/notifications/js/useNotificationsInbox.js'
import { useAppI18n } from '@/i18n/useAppI18n.js'

const { t } = useAppI18n()
const inbox = useNotificationsInbox()
const {
  items, unreadCount, loading, listTotal, listPageSize, sourceModules, hasUnread, markRead, markAllRead,
} = inbox
const {
  showOnlyUnread, showArchived, sourceFilter, searchQuery, hasSearch, hasActiveFilters,
  currentPage, goToPage, totalPages, highlightedId, refresh, resetFilters,
} = useNotificationHistory(inbox)
const { busyGroup, runGroupAction, archiveItem, unarchiveItem } = useNotificationActions(inbox)

const groupedItems = computed(() => groupNotificationsByDate(items.value))
const headerBadge = computed(() => {
  if (hasUnread.value) return { text: String(unreadCount.value), tone: 'primary' }
  if (listTotal.value) return { text: String(listTotal.value), tone: 'muted' }
  return null
})

const emptyTitle = computed(() => {
  if (hasSearch.value) return t('settings.inbox.nothingFound')
  if (showArchived.value) return t('settings.inbox.archiveEmpty')
  if (showOnlyUnread.value) return t('settings.inbox.noUnread')
  if (sourceFilter.value) return t('settings.inbox.nothingFound')
  return t('settings.inbox.empty')
})

function handleMarkAllRead() {
  return markAllRead({ source_module: sourceFilter.value })
}

function openNotificationSettings() {
  window.dispatchEvent(new CustomEvent('ergo:open-user-settings', {
    detail: { tab: 'notifications' },
  }))
}
</script>

<template>
  <div class="notif-page card h-100">
    <div class="card-header notif-page__header">
      <h1 class="notif-page__title">
        <Bell :size="20" aria-hidden="true" />
        <span>{{ t('settings.inbox.title') }}</span>
        <span v-if="headerBadge" class="notif-page__badge" :class="headerBadge.tone === 'primary' ? 'notif-page__badge--primary' : 'notif-page__badge--muted'">
          {{ headerBadge.text }}
        </span>
      </h1>
      <div class="notif-page__header-actions">
        <IconActionButton
          :text="t('settings.inbox.settings')" :icon="Settings" size="sm" :icon-size="16"
          @click="openNotificationSettings"
        />
        <IconActionButton
          :text="t('settings.inbox.refresh')" :icon="RefreshCw" size="sm" :icon-size="16"
          :loading="loading" @click="refresh"
        />
        <button v-if="hasUnread && !showArchived" type="button" class="ui-btn ui-btn--primary notif-page__mark-all" @click="handleMarkAllRead">
          <CheckCheck :size="16" aria-hidden="true" />
          {{ sourceFilter ? t('settings.inbox.readByFilter') : t('settings.inbox.readAll') }}
        </button>
      </div>
    </div>

    <div class="card-body notif-page__body">
      <NotificationFilters
        v-model:unread="showOnlyUnread" v-model:archived="showArchived"
        v-model:query="searchQuery" v-model:source="sourceFilter"
        :sources="sourceModules" :unread-count="unreadCount" :active="hasActiveFilters"
        @reset="resetFilters"
      />

      <LoadingContentArea :loading="loading" min-height="10rem">
        <div v-if="items.length === 0" class="notif-page__empty text-muted">
          <BellOff :size="40" class="opacity-50" aria-hidden="true" />
          <p>{{ emptyTitle }}</p>
          <button v-if="hasActiveFilters" type="button" class="ui-btn ui-btn--secondary notif-page__reset-empty" @click="resetFilters">
            <FilterX :size="14" aria-hidden="true" />
            {{ t('settings.inbox.resetFilters') }}
          </button>
        </div>

        <template v-else>
          <NotificationGroup
            v-for="group in groupedItems" :key="group.key" :group="group"
            :archived="showArchived" :busy-group="busyGroup" @action="runGroupAction(group, $event)"
          >
            <NotificationItem
              v-for="item in group.items" :key="item.id" :notification="item"
              :highlighted="item.id === highlightedId" :archived-view="showArchived" :date-style="group.dateStyle"
              @mark-read="markRead" @archive="archiveItem" @unarchive="unarchiveItem"
            />
          </NotificationGroup>

          <Pagination
            v-if="listTotal > 0" :model-value="currentPage" class="notif-page__pagination"
            :total-pages="totalPages" :total-items="listTotal" :page-size="listPageSize"
            :disabled="loading" variant="full" layout="toolbar" @update:model-value="goToPage"
          />
        </template>
      </LoadingContentArea>
    </div>
  </div>
</template>

<style scoped lang="scss">
.notif-page {
  border: 1px solid var(--color-border);
  background-color: var(--bs-card-bg);
  color: var(--color-primary-text);
}

.notif-page__header {
  display: flex;
  flex-wrap: wrap;
  gap: 0.75rem;
  justify-content: space-between;
  align-items: center;
  background-color: var(--bs-card-bg);
  border-bottom: 1px solid var(--color-border);
  padding-top: 0.85rem;
  padding-bottom: 0.85rem;
}

.notif-page__title {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 0.5rem;
  margin: 0;
  font-size: 1.15rem;
  font-weight: 600;
  color: var(--color-primary-text);
}

.notif-page__badge {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  min-width: 1.5rem;
  padding: 0.15rem 0.45rem;
  border-radius: 999px;
  font-size: 0.75rem;
  font-weight: 650;
  line-height: 1.2;
  font-variant-numeric: tabular-nums;

  &--primary {
    color: var(--bs-primary-text-emphasis, var(--color-primary-text));
    background-color: var(--bs-primary-bg-subtle, var(--color-secondary-background));
    border: 1px solid var(--bs-primary-border-subtle, var(--color-border));
  }

  &--muted {
    color: var(--color-secondary-text);
    background-color: var(--color-secondary-background);
    border: 1px solid var(--color-border);
  }
}

.notif-page__header-actions {
  display: flex;
  gap: 0.5rem;
  flex-wrap: wrap;
  align-items: center;
}

.notif-page__mark-all {
  display: inline-flex;
  align-items: center;
  gap: 0.35rem;
}

.notif-page__body {
  display: flex;
  flex-direction: column;
  gap: 0;
}

.notif-page__empty {
  display: flex;
  flex-direction: column;
  align-items: center;
  text-align: center;
  padding: 3rem 1rem;

  p {
    margin: 0.75rem 0 0;
  }
}

.notif-page__reset-empty {
  display: inline-flex;
  align-items: center;
  gap: 0.35rem;
  margin-top: 1rem;
}

.notif-page__pagination {
  margin-top: 1rem;
}
</style>
