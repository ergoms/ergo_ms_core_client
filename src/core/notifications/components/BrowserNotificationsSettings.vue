<script setup>
import { computed, onMounted, onUnmounted, ref } from 'vue'
import { Bell } from '@lucide/vue'
import SettingsCard from '@/components/SettingsCard.vue'
import SettingsSwitchRow from '@/components/SettingsSwitchRow.vue'
import { useAppI18n } from '@/i18n/useAppI18n.js'
import { useToast } from '@/js/utils/toast.js'
import {
  BROWSER_NOTIFICATION_PREFS, browserNotificationSettings, browserPermission,
  showSystemNotification, writeBrowserNotificationPref,
} from '../js/browserNotificationPrefs.js'
import { playNotificationSound } from '../js/notificationSound.js'

const { t } = useAppI18n()
const toast = useToast()
const settings = ref(browserNotificationSettings())
const permission = ref(browserPermission())
const busy = ref(false)

const rows = [
  { key: 'enabled', label: 'show' },
  { key: 'privacy', label: 'hideDetails' },
  { key: 'sound', label: 'sound' },
]

const permissionHint = computed(() => {
  if (permission.value === 'denied') return t('settings.browserNotifications.denied')
  if (permission.value === 'unsupported') return t('settings.browserNotifications.unsupported')
  return ''
})

function syncSettings() {
  settings.value = browserNotificationSettings()
  permission.value = browserPermission()
}

async function ensurePermission() {
  busy.value = true
  try {
    permission.value = browserPermission()
    if (permission.value === 'default') {
      permission.value = await window.Notification.requestPermission()
    }
    return permission.value === 'granted'
  } catch {
    permission.value = 'unsupported'
    return false
  } finally {
    busy.value = false
  }
}

function updateSetting(key, enabled) {
  writeBrowserNotificationPref(BROWSER_NOTIFICATION_PREFS[key], enabled)
  settings.value[key] = enabled
  if (key === 'enabled' && enabled) void ensurePermission()
}

async function handlePreview() {
  playNotificationSound()
  if (!await ensurePermission()) {
    if (permission.value === 'unsupported') toast.info(t('settings.browserNotifications.unavailableToast'))
    else toast.warning(t('settings.browserNotifications.allowInBrowser'))
    return
  }
  const sent = showSystemNotification({
    body: t('settings.browserNotifications.sampleBody'),
    tag: 'ergo-browser-notif-preview',
  }, t('settings.browserNotifications.privateBody'))
  if (sent) toast.success(t('settings.browserNotifications.testSent'))
  else toast.info(t('settings.browserNotifications.unavailableToast'))
}

onMounted(() => {
  window.addEventListener('storage', syncSettings)
  window.addEventListener('focus', syncSettings)
})
onUnmounted(() => {
  window.removeEventListener('storage', syncSettings)
  window.removeEventListener('focus', syncSettings)
})
</script>

<template>
  <section>
    <p class="small text-muted mb-2">{{ t('settings.browserNotifications.intro') }}</p>
    <SettingsCard :show-footer="settings.enabled">
      <SettingsSwitchRow
        v-for="({ key, label }, index) in rows" :key="key"
        :id="'browser-notif-' + key" :model-value="settings[key]"
        :label="t('settings.browserNotifications.' + label)"
        :hint="t('settings.browserNotifications.' + label + 'Hint')"
        :disabled="key === 'enabled' && busy" :last="index === rows.length - 1"
        @update:model-value="updateSetting(key, $event)"
      />
      <template #footer>
        <button type="button" class="ui-btn ui-btn--secondary" :disabled="busy" @click="handlePreview">
          <Bell :size="14" aria-hidden="true" />
          {{ t('settings.browserNotifications.preview') }}
        </button>
      </template>
    </SettingsCard>
    <p v-if="permissionHint" class="small text-muted mt-2" role="status">{{ permissionHint }}</p>
  </section>
</template>
