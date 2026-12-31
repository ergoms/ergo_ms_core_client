<script setup>
import { computed } from 'vue'
import { FilterX } from '@lucide/vue'
import IconActionButton from '@/components/IconActionButton.vue'
import SearchInput from '@/components/SearchInput.vue'
import SelectBox from '@/components/SelectBox.vue'
import { useAppI18n } from '@/i18n/useAppI18n.js'

const { t } = useAppI18n()
const props = defineProps({
  sources: { type: Array, required: true },
  unreadCount: { type: Number, required: true },
  active: Boolean,
})
const emit = defineEmits(['reset'])
const showOnlyUnread = defineModel('unread', { type: Boolean, required: true })
const showArchived = defineModel('archived', { type: Boolean, required: true })
const sourceFilter = defineModel('source', { type: String, default: null })
const searchQuery = defineModel('query', { type: String, required: true })

const sourceSelectOptions = computed(() => props.sources.map(item => {
  if (typeof item === 'string') return item ? { id: item, name: item } : null
  const id = item?.id || item?.module
  return id ? { id, name: item.name || item.module_label || id } : null
}).filter(Boolean))
</script>

<template>
  <div class="notif-page__filters" role="toolbar" :aria-label="t('settings.inbox.filtersAria')">
    <div class="notif-page__seg" role="group" :aria-label="t('settings.inbox.statusAria')">
      <button type="button" class="notif-page__seg-btn" :class="{ 'is-active': !showOnlyUnread }" :aria-pressed="!showOnlyUnread" @click="showOnlyUnread = false">
        {{ t('settings.inbox.all') }}
      </button>
      <button type="button" class="notif-page__seg-btn" :class="{ 'is-active': showOnlyUnread }" :aria-pressed="showOnlyUnread" @click="showOnlyUnread = true">
        {{ t('settings.inbox.unreadOnly') }}
        <span v-if="unreadCount > 0" class="notif-page__seg-count" aria-hidden="true">{{ unreadCount }}</span>
      </button>
    </div>

    <div class="notif-page__seg" role="group" :aria-label="t('settings.inbox.scopeAria')">
      <button type="button" class="notif-page__seg-btn" :class="{ 'is-active': !showArchived }" :aria-pressed="!showArchived" @click="showArchived = false">
        {{ t('settings.inbox.active') }}
      </button>
      <button type="button" class="notif-page__seg-btn" :class="{ 'is-active': showArchived }" :aria-pressed="showArchived" @click="showArchived = true">
        {{ t('settings.inbox.archive') }}
      </button>
    </div>

    <SearchInput
      v-model="searchQuery" :placeholder="t('settings.inbox.searchPlaceholder')"
      show-icon layout="grow" background="secondary" focus-border="primary"
    />
    <div v-if="sourceSelectOptions.length" class="notif-page__source">
      <SelectBox
        v-model="sourceFilter" :aria-label="t('settings.inbox.moduleAria')" :options="sourceSelectOptions"
        value-key="id" label-key="name" :all-label="t('settings.inbox.allSources')" :full-width="false"
      />
    </div>
    <IconActionButton
      v-if="active" :text="t('settings.inbox.resetFilters')" :icon="FilterX"
      size="sm" :icon-size="16" @click="emit('reset')"
    />
  </div>
</template>

<style scoped lang="scss">
.notif-page__filters {
  display: flex;
  flex-wrap: wrap;
  gap: 0.5rem 0.625rem;
  align-items: center;
  margin: 0 0 1rem;
  padding: 0 0 0.85rem;
  border-bottom: 1px solid var(--color-border);

  :deep(.search-input) {
    --search-input-height: 2.15rem;
    --search-input-font-size: 0.8125rem;
    min-width: 12rem;
  }
}

.notif-page__seg {
  display: inline-flex;
  align-items: stretch;
  flex: 0 0 auto;
  padding: 0.2rem;
  gap: 0.15rem;
  border: 1px solid var(--color-border);
  border-radius: 0.5rem;
  background: var(--color-secondary-background);
}

.notif-page__seg-btn {
  @include ui-reduced-motion;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 0.35rem;
  min-height: 1.75rem;
  padding: 0.25rem 0.7rem;
  border: none;
  border-radius: 0.375rem;
  background: transparent;
  color: var(--color-secondary-text);
  font-size: 0.8125rem;
  font-weight: 500;
  line-height: 1.2;
  white-space: nowrap;
  cursor: pointer;
  transition:
    background-color 0.15s ease,
    color 0.15s ease,
    box-shadow 0.15s ease;

  &:hover:not(.is-active) {
    color: var(--color-primary-text);
    background: var(--color-hover-background);
  }

  &.is-active {
    background: var(--bs-card-bg);
    color: var(--color-primary-text);
    box-shadow: 0 0 0 1px var(--color-border);
    font-weight: 600;
  }

  &:focus-visible {
    outline: 2px solid var(--color-accent, var(--bs-primary));
    outline-offset: 1px;
  }
}

.notif-page__seg-count {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  min-width: 1.15rem;
  height: 1.15rem;
  padding: 0 0.3rem;
  border-radius: 999px;
  font-size: 0.6875rem;
  font-weight: 650;
  font-variant-numeric: tabular-nums;
  line-height: 1;
  color: var(--bs-primary-text-emphasis, var(--color-primary-text));
  background: var(--bs-primary-bg-subtle, var(--bs-card-bg));
  border: 1px solid var(--bs-primary-border-subtle, var(--color-border));
}

.notif-page__source {
  flex: 0 0 auto;
  min-width: 160px;
  display: flex;
  align-items: center;

  :deep(.select-box) {
    --select-box-font-size: 0.8125rem;
    --select-box-trigger-min-height: 2.15rem;
    --select-box-item-padding-y: 0.25rem;
    --select-box-item-padding-x: 0.5rem;
    width: 100%;
  }

  :deep(.form-label) {
    display: none;
  }
}

@media (width < $ui-bp-sm) {
  .notif-page__source {
    margin-left: 0;
    width: 100%;
    min-width: 0;
  }
}
</style>
