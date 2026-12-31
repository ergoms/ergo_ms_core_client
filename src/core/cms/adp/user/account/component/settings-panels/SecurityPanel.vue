<script setup>
import SettingsPanel from './SettingsPanel.vue'
import { computed, ref, onMounted, onBeforeUnmount, watch, defineAsyncComponent } from 'vue'
import SettingsSelectRow from '@/components/SettingsSelectRow.vue'
import SettingsSwitchRow from '@/components/SettingsSwitchRow.vue'
import SettingsCard from '@/components/SettingsCard.vue'
import SettingsCardRow from '@/components/SettingsCardRow.vue'
import { useAppI18n } from '@/i18n/useAppI18n.js'
import { useProfile } from '@/core/cms/js/profileService.js'
import { useToast } from '@/js/utils/toast.js'
import {
  EXTERNAL_LINKS_CHANGE_EVENT,
  externalLinkSettingsKey,
  readExternalLinkPreferences,
  updateExternalLinkPreferences,
} from '@/js/utils/externalLinkPreferences.js'
import SessionList from './SessionList.vue'

const ChangePasswordModal = defineAsyncComponent(() => import('./ChangePasswordModal.vue'))

const { t } = useAppI18n()

const PROFILE_VISIBILITY_OPTIONS = computed(() => [
  { id: 'public', name: t('settings.security.visibilityPublic') },
  { id: 'friends', name: t('settings.security.visibilityFriends') },
  { id: 'private', name: t('settings.security.visibilityPrivate') },
])

const toast = useToast()
const { getDevices, deleteDevice } = useProfile()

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

onMounted(() => {
  window.addEventListener(EXTERNAL_LINKS_CHANGE_EVENT, syncLinkSettings)
  window.addEventListener('storage', syncLinkSettings)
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

    <SessionList :fetch-devices="getDevices" :revoke-device="deleteDevice" />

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
</style>
