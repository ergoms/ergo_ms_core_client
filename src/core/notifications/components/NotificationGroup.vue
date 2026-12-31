<script setup>
import { computed } from 'vue'
import { Archive, ArchiveRestore, CheckCheck } from '@lucide/vue'
import IconActionButton from '@/components/IconActionButton.vue'
import { useAppI18n } from '@/i18n/useAppI18n.js'

const { t } = useAppI18n()
const props = defineProps({
  group: { type: Object, required: true },
  archived: Boolean,
  busyGroup: { type: Object, default: null },
})
const emit = defineEmits(['action'])
const hasUnread = computed(() => props.group.items.some(item => !item.is_read))
const busyAction = computed(() => props.busyGroup?.key === props.group.key ? props.busyGroup.action : null)
</script>

<template>
  <section class="notif-page__group" :aria-label="group.label">
    <div class="notif-page__group-head">
      <h2 class="notif-page__group-label">
        {{ group.label }}
        <span class="notif-page__group-count">({{ group.items.length }})</span>
      </h2>
      <div class="notif-page__group-actions" role="group" :aria-label="t('settings.inbox.groupActionsAria', { label: group.label })">
        <IconActionButton
          v-if="!archived && hasUnread" :icon="CheckCheck" size="sm" :icon-size="14"
          :text="t('settings.inbox.readGroup')" :aria-label="t('settings.inbox.readGroupAria', { label: group.label })"
          :disabled="Boolean(busyGroup)" :loading="busyAction === 'read'" @click="emit('action', 'read')"
        />
        <IconActionButton
          v-if="archived" :icon="ArchiveRestore" size="sm" :icon-size="14"
          :text="t('settings.inbox.unarchiveGroup')" :aria-label="t('settings.inbox.unarchiveGroupAria', { label: group.label })"
          :disabled="Boolean(busyGroup)" :loading="busyAction === 'unarchive'" @click="emit('action', 'unarchive')"
        />
        <IconActionButton
          v-else :icon="Archive" size="sm" :icon-size="14"
          :text="t('settings.inbox.archiveGroup')" :aria-label="t('settings.inbox.archiveGroupAria', { label: group.label })"
          :disabled="Boolean(busyGroup)" :loading="busyAction === 'archive'" @click="emit('action', 'archive')"
        />
      </div>
    </div>
    <ul class="notif-page__list">
      <slot />
    </ul>
  </section>
</template>

<style scoped lang="scss">
.notif-page__group {
  margin-bottom: 1.25rem;
}

.notif-page__group-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 0.75rem;
  margin: 0 0 0.4rem;
  padding: 0 0.15rem;
  min-height: 32px;
}

.notif-page__group-label {
  margin: 0;
  font-size: 0.875rem;
  font-weight: 650;
  text-transform: uppercase;
  letter-spacing: 0.04em;
  color: var(--color-secondary-text);
  display: flex;
  align-items: baseline;
  gap: 0.35rem;
}

.notif-page__group-count {
  font-weight: 600;
  letter-spacing: 0;
  text-transform: none;
  font-variant-numeric: tabular-nums;
  opacity: 0.85;
}

.notif-page__group-actions {
  display: flex;
  align-items: center;
  gap: 0.1rem;
  flex: 0 0 auto;
}

.notif-page__list {
  list-style: none;
  margin: 0;
  padding: 0;
  border: 1px solid var(--color-border);
  border-radius: 8px;
  overflow: hidden;
  background-color: var(--bs-card-bg);

  :deep(.notif-item) {
    border-radius: 0;
    border-bottom: 1px solid var(--color-border);

    &:last-child {
      border-bottom: none;
    }
  }
}

@media (width < $ui-bp-sm) {
  .notif-page__group-head {
    flex-wrap: wrap;
  }
}
</style>
