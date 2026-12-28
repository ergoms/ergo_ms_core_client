<script setup>
import SettingsPanel from './SettingsPanel.vue'
import { computed, inject, onActivated, onMounted, onUnmounted, watch, nextTick } from 'vue'
import { ChevronRight } from '@lucide/vue'
import LoadingContentArea from '@/components/LoadingContentArea.vue'
import SettingsSelectRow from '@/components/SettingsSelectRow.vue'
import SettingsSwitchRow from '@/components/SettingsSwitchRow.vue'
import SettingsCard from '@/components/SettingsCard.vue'
import { useAppI18n } from '@/i18n/useAppI18n.js'
import { useUserStore } from '@/core/cms/js/userStore.js'
import { useToast } from '@/js/utils/toast.js'
import { AUTO_ARCHIVE_DAYS, notificationChannels } from '@/core/notifications/js/notificationPreferences.js'
import { SIDEBAR_ACTIVITY_DAYS } from '@/core/notifications/js/sidebarActivity.js'
import { useNotificationSettings } from '@/core/notifications/js/useNotificationSettings.js'
import {
  NOTIFICATION_NAV_KEY,
  anchorIdBrowser,
  anchorIdCategory,
  anchorIdGlobal,
  anchorIdModule,
  anchorIdModules,
  anchorIdRetention,
} from '@/core/notifications/js/useNotificationSettingsNav.js'
import NotificationSettingsTable from '@/core/notifications/components/NotificationSettingsTable.vue'
import BrowserNotificationsSettings from '@/core/notifications/components/BrowserNotificationsSettings.vue'

const { t } = useAppI18n()
const toast = useToast()
const userStore = useUserStore()
const notificationNav = inject(NOTIFICATION_NAV_KEY, null)

const {
  loading,
  saving,
  loadError,
  globalSwitches,
  sections,
  sidebarActivityDays,
  autoArchiveDays,
  load,
  toggleEvent,
  toggleGlobal,
} = useNotificationSettings(() => toast.error(t('settings.notifications.saveFailed')))

function dayOptions(presets, key) {
  return computed(() => presets.map(id => ({
    id, name: t('settings.notifications.' + key + '.' + id),
  })))
}

const activityDaysOptions = dayOptions(SIDEBAR_ACTIVITY_DAYS, 'activityDays')
const archiveDaysOptions = dayOptions(AUTO_ARCHIVE_DAYS, 'archiveDays')
const channels = computed(() => notificationChannels(t))

const modulesGroupExpanded = computed(
  () => notificationNav?.modulesGroupExpanded?.value ?? true,
)

const userEmail = computed(() => userStore.profile?.email || '')

async function syncNavAnchors() {
  if (!notificationNav) return
  notificationNav.setSections(sections.value)
  await nextTick()
  notificationNav.syncAnchors()
}

watch(sections, syncNavAnchors, { flush: 'post' })

onMounted(() => {
  if (!userStore.isInitialized) {
    userStore.ensureUserReady().catch(() => { /* email в заголовке опционален */ })
  }
  void load()
})

onActivated(syncNavAnchors)

onUnmounted(() => {
  notificationNav?.teardownObserver()
})
</script>

<template>
  <SettingsPanel
    :title="t('settings.notifications.title')"
    :hint="userEmail ? t('settings.notifications.forUser', { email: userEmail }) : ''"
    :status="saving ? t('settings.notifications.saving') : ''"
  >
    <LoadingContentArea :loading="loading" min-height="8rem">
      <div v-if="loadError" class="notif-panel__empty text-muted">
        {{ t('settings.notifications.loadFailed') }}
        <button type="button" class="ui-btn ui-btn--secondary" @click="load">{{ t('settings.notifications.retry') }}</button>
      </div>

      <template v-else>
        <section :id="anchorIdBrowser()" class="notif-panel__anchor notif-panel__section">
          <h3 class="notif-panel__section-title">{{ t('settings.browserNotifications.caption') }}</h3>
          <BrowserNotificationsSettings />
        </section>

        <section :id="anchorIdRetention()" class="notif-panel__anchor notif-panel__section">
          <h3 class="notif-panel__section-title">{{ t('settings.notifications.inboxRetention') }}</h3>
          <SettingsCard>
            <SettingsSelectRow id="notif-sidebar-activity-days" v-model="sidebarActivityDays" :label="t('settings.notifications.activityInBellLabel')" :hint="t('settings.notifications.activityInBellHint')"
              :options="activityDaysOptions" control-size="sm" />
            <SettingsSelectRow id="notif-auto-archive-days" v-model="autoArchiveDays" :label="t('settings.notifications.autoArchiveLabel')" :hint="t('settings.notifications.autoArchiveHint')"
              :options="archiveDaysOptions" control-size="sm" last />
          </SettingsCard>
        </section>

        <section :id="anchorIdGlobal()" class="notif-panel__anchor notif-panel__section">
          <h3 class="notif-panel__section-title">{{ t('settings.notifications.channels') }}</h3>
          <SettingsCard>
            <SettingsSwitchRow
              v-for="(channel, index) in channels" :key="channel.key"
              :id="'notif-global-' + channel.key" :label="channel.label" :hint="channel.hint"
              :model-value="globalSwitches[channel.key]" :last="index === channels.length - 1"
              @update:model-value="toggleGlobal(channel.key, $event)"
            />
          </SettingsCard>
        </section>

        <div v-if="!sections.length" class="notif-panel__empty text-muted">
          {{ t('settings.notifications.noConfigurable') }}
        </div>

        <section v-else :id="anchorIdModules()" class="notif-panel__anchor notif-panel__modules-group">
          <button type="button" class="notif-panel__module-header" aria-controls="notif-modules-body" :aria-expanded="modulesGroupExpanded" @click="notificationNav?.toggleModulesGroupExpanded()">
            <span class="notif-panel__section-title notif-panel__section-title--inline">
              {{ t('settings.notifications.moduleNotifications') }}
            </span>
            <ChevronRight :size="18" class="notif-panel__module-chevron" aria-hidden="true" />
          </button>

          <Transition name="nav-sublist">
            <div id="notif-modules-body" v-if="modulesGroupExpanded" class="notif-panel__modules-body">
              <div
                v-for="section in sections"
                :key="section.module"
                :id="anchorIdModule(section.module)"
                class="notif-panel__anchor notif-panel__module-block"
              >
                <button
                  type="button"
                  class="notif-panel__module-header notif-panel__module-header--nested"
                  :aria-controls="anchorIdModule(section.module) + '-categories'"
                  :aria-expanded="notificationNav?.isModuleExpanded(section.module) ?? true"
                  @click="notificationNav?.toggleModuleExpanded(section.module)"
                >
                  <span class="notif-panel__module-title">{{ section.module_label }}</span>
                  <ChevronRight :size="16" class="notif-panel__module-chevron" aria-hidden="true" />
                </button>

                <Transition name="nav-sublist">
                  <div
                    :id="anchorIdModule(section.module) + '-categories'"
                    v-if="notificationNav?.isModuleExpanded(section.module) ?? true"
                    class="notif-panel__module-categories"
                  >
                    <div
                      v-for="category in section.categories"
                      :key="`${section.module}:${category.category}`"
                      :id="anchorIdCategory(section.module, category.category)"
                      class="notif-panel__anchor notif-panel__section notif-panel__section--nested"
                    >
                      <p class="notif-panel__caption">{{ category.category_label }}</p>
                      <SettingsCard>
                        <NotificationSettingsTable
                          :events="category.events"
                          :source-module="section.module"
                          :global-switches="globalSwitches"
                          @toggle="toggleEvent"
                        />
                      </SettingsCard>
                    </div>
                  </div>
                </Transition>
              </div>
            </div>
          </Transition>
        </section>
      </template>
    </LoadingContentArea>
  </SettingsPanel>
</template>

<style scoped lang="scss">
.notif-panel__anchor {
  scroll-margin-top: 0.75rem;
}

.notif-panel__section-title {
  margin: 0 0 0.75rem;
  font-size: 1rem;
  font-weight: 600;
  color: var(--color-primary-text);

  &--inline {
    margin: 0;
  }
}

.notif-panel__module-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 0.5rem;
  width: 100%;
  margin: 0 0 0.75rem;
  padding: 0;
  border: none;
  background: transparent;
  text-align: left;
  cursor: pointer;
  transition: opacity 0.15s ease;

  &:hover {
    opacity: 0.85;
  }

  &:focus-visible {
    outline: 2px solid var(--bs-primary);
    outline-offset: 2px;
  }

  &[aria-expanded='true'] .notif-panel__module-chevron {
    transform: rotate(90deg);
  }

  &--nested {
    margin-bottom: 0.5rem;
  }
}

.notif-panel__module-title {
  margin: 0;
  font-size: 0.9375rem;
  font-weight: 600;
  color: var(--color-primary-text);
}

.notif-panel__module-chevron {
  transition: transform 0.15s ease;
  @include ui-reduced-motion;
  flex-shrink: 0;
  color: var(--color-secondary-text);
}

.notif-panel__modules-group {
  margin-bottom: 0.25rem;
}

.notif-panel__modules-body {
  overflow: hidden;
}

.notif-panel__module-categories {
  overflow: hidden;
}

.notif-panel__module-block {
  margin-bottom: 1.25rem;

  &:last-child {
    margin-bottom: 0;
  }
}

.notif-panel__caption {
  margin: 0 0 0.375rem;
  font-size: 0.6875rem;
  font-weight: 600;
  letter-spacing: 0.04em;
  text-transform: uppercase;
  color: var(--color-secondary-text, rgba(128, 128, 128, 0.95));
}

.notif-panel__section {
  margin-bottom: 1.25rem;

  &--nested {
    margin-bottom: 0.75rem;

    &:last-child {
      margin-bottom: 0;
    }
  }

  &:last-child {
    margin-bottom: 0;
  }
}

.notif-panel__empty {
  padding: 1rem 0;
  font-size: 0.875rem;
}

.nav-sublist-enter-active,
.nav-sublist-leave-active {
  transition: opacity 0.15s ease, max-height 0.2s ease;
  max-height: 4000px;
  @include ui-reduced-motion;
}

.nav-sublist-enter-from,
.nav-sublist-leave-to {
  opacity: 0;
  max-height: 0;
}
</style>
