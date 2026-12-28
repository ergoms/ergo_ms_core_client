<script setup>
import SettingsPanel from './SettingsPanel.vue'
import { computed, ref, onMounted, onBeforeUnmount, watch, defineAsyncComponent } from 'vue'
import SettingsSelectRow from '@/components/SettingsSelectRow.vue'
import SettingsSwitchRow from '@/components/SettingsSwitchRow.vue'
import SettingsCard from '@/components/SettingsCard.vue'
import SettingsCardRow from '@/components/SettingsCardRow.vue'
import LoadingContentArea from '@/components/LoadingContentArea.vue'
import { useAppI18n } from '@/i18n/useAppI18n.js'
import { useProfile } from '@/core/cms/js/profileService.js'
import { useToast } from '@/js/utils/toast.js'
import {
  EXTERNAL_LINKS_CHANGE_EVENT,
  externalLinkSettingsKey,
  readExternalLinkPreferences,
  updateExternalLinkPreferences,
} from '@/js/utils/externalLinkPreferences.js'
import Pagination from '@/components/Pagination.vue'
import SessionCard from './SessionCard.vue'

const ChangePasswordModal = defineAsyncComponent(() => import('./ChangePasswordModal.vue'))

const { t } = useAppI18n()

const PROFILE_VISIBILITY_OPTIONS = computed(() => [
  { id: 'public', name: t('settings.security.visibilityPublic') },
  { id: 'friends', name: t('settings.security.visibilityFriends') },
  { id: 'private', name: t('settings.security.visibilityPrivate') },
])

const PAGE_SIZE = 5

const toast = useToast()
const { getDevices, deleteDevice, formatDeviceData } = useProfile()

const privacyLockedValue = ref('private')
const showPasswordModal = ref(false)
const linkSettings = ref(readExternalLinkPreferences())

function syncLinkSettings() {
  linkSettings.value = readExternalLinkPreferences()
}

function changeLinkWarning(enabled) {
  if (!updateExternalLinkPreferences({ enabled })) {
    toast.error(t('settings.security.externalLinks.saveFailed'))
  }
}

function resetLinkPermissions() {
  if (updateExternalLinkPreferences({ hosts: [] })) {
    toast.success(t('settings.security.externalLinks.resetDone'))
  } else {
    toast.error(t('settings.security.externalLinks.saveFailed'))
  }
}

watch(externalLinkSettingsKey, syncLinkSettings)

const loading = ref(true)
const devices = ref([])
const deletingDeviceId = ref(null)
const currentPage = ref(1)

const rowsForPage = computed(() => {
  const start = (currentPage.value - 1) * PAGE_SIZE
  return devices.value.slice(start, start + PAGE_SIZE)
})

const totalPages = computed(() => Math.max(1, Math.ceil(devices.value.length / PAGE_SIZE)))
watch(totalPages, pages => {
  currentPage.value = Math.min(currentPage.value, pages)
})

const fetchDevices = async () => {
  try {
    loading.value = true
    const response = await getDevices()
    devices.value = response.map((device) => formatDeviceData(device))
  } catch (error) {
    logError('Не удалось загрузить сессии', error)
    toast.error(t('settings.security.loadSessionsFailed'))
  } finally {
    loading.value = false
  }
}

const handleRevoke = async (id) => {
  if (deletingDeviceId.value != null) return

  const target = devices.value.find((device) => device.id === id)
  if (target?.isCurrent) {
    toast.warning(t('settings.security.cannotRevokeCurrent'))
    return
  }

  try {
    deletingDeviceId.value = id
    await deleteDevice(id)
    devices.value = devices.value.filter((device) => device.id !== id)
    toast.success(t('settings.security.sessionRevoked'))
  } catch (error) {
    logError('Не удалось отозвать сессию', error)
    const message = error.response?.data?.error || t('settings.security.revokeFailed')
    toast.error(message)
  } finally {
    deletingDeviceId.value = null
  }
}

onMounted(() => {
  window.addEventListener(EXTERNAL_LINKS_CHANGE_EVENT, syncLinkSettings)
  window.addEventListener('storage', syncLinkSettings)
  fetchDevices()
})
onBeforeUnmount(() => {
  window.removeEventListener(EXTERNAL_LINKS_CHANGE_EVENT, syncLinkSettings)
  window.removeEventListener('storage', syncLinkSettings)
})
</script>

<template>
  <SettingsPanel :title="t('settings.security.title')">
    <SettingsCard class="security-panel__stack">
      <SettingsSelectRow id="security-privacy" v-model="privacyLockedValue" :label="t('settings.security.privacy')"
        :options="PROFILE_VISIBILITY_OPTIONS" disabled />

      <SettingsCardRow :label="t('settings.security.password')" :hint="t('settings.security.passwordHint')" control-size="auto" last>
        <button type="button" class="ui-btn ui-btn--secondary" @click="showPasswordModal = true">
          {{ t('settings.security.changePasswordBtn') }}
        </button>
      </SettingsCardRow>
    </SettingsCard>

    <h2 class="security-panel__caption">{{ t('settings.security.externalLinks.title') }}</h2>
    <SettingsCard class="security-panel__stack" :show-footer="linkSettings.enabled && linkSettings.hosts.length > 0">
      <SettingsSwitchRow
        id="warn-on-external-links"
        :label="t('settings.security.externalLinks.enabled')"
        :hint="t('settings.security.externalLinks.hint')"
        :model-value="linkSettings.enabled"
        :disabled="!externalLinkSettingsKey"
        last
        @update:model-value="changeLinkWarning"
      />
      <template #footer>
        <button
          type="button"
          class="ui-btn ui-btn--secondary"
          :disabled="!externalLinkSettingsKey"
          @click="resetLinkPermissions"
        >
          {{ t('settings.security.externalLinks.reset') }}
        </button>
      </template>
    </SettingsCard>

    <h2 class="security-panel__caption">{{ t('settings.security.activeSessions') }}</h2>
    <SettingsCard>
      <LoadingContentArea :loading="loading" min-height="6rem">
        <div v-if="!devices.length" class="sessions__empty text-muted small py-3 px-2">
          {{ t('settings.security.noSessions') }}
        </div>

        <div v-else class="sessions__list">
          <SessionCard v-for="device in rowsForPage" :key="device.id" :device="device" :revoking="deletingDeviceId === device.id" @revoke="handleRevoke"/>
        </div>

        <Pagination
          v-model="currentPage" :total-pages="totalPages" :total-items="devices.length"
          :page-size="PAGE_SIZE" variant="simple" layout="toolbar"
        />
      </LoadingContentArea>
    </SettingsCard>

    <p class="sessions__disclaimer text-muted small mt-2 mb-0">
      {{ t('settings.security.sessionsDisclaimer') }}
    </p>

    <ChangePasswordModal v-if="showPasswordModal" :show="showPasswordModal" @close="showPasswordModal = false"/>
  </SettingsPanel>
</template>

<style scoped lang="scss">
.security-panel__stack {
  margin-bottom: 1rem;
}

.security-panel__caption {
  margin: 0 0 0.375rem;
  font-size: 0.6875rem;
  font-weight: 600;
  letter-spacing: 0.04em;
  text-transform: uppercase;
  color: var(--color-secondary-text, rgba(128, 128, 128, 0.95));
}

.sessions__list {
  display: flex;
  flex-direction: column;
}

.sessions__empty {
  text-align: center;
}

.sessions__disclaimer {
  font-size: 0.675rem;
  max-width: 36rem;
}
</style>
