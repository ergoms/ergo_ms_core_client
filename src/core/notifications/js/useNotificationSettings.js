import { computed, onScopeDispose, ref } from 'vue'
import { clampSidebarActivityDays, SIDEBAR_ACTIVITY_DAYS_DEFAULT } from './sidebarActivity.js'
import { AUTO_ARCHIVE_DEFAULT, channelEditable, clampAutoArchiveDays } from './notificationPreferences.js'
import { notificationsApi } from './notifications-api.js'
import { setSidebarActivityDays as applyInboxSidebarActivityDays } from './useNotificationsInbox.js'

const SAVE_DEBOUNCE_MS = 400

export function useNotificationSettings(onSaveError) {
  const loading = ref(true)
  const saving = ref(false)
  const loadError = ref(false)
  const globalSwitches = ref({ in_app: true, email: true })
  const sections = ref([])
  const sidebarDays = ref(SIDEBAR_ACTIVITY_DAYS_DEFAULT)
  const archiveDays = ref(AUTO_ARCHIVE_DEFAULT)
  let pending = new Map()
  let saveTimer = null

  async function load() {
    loading.value = true
    loadError.value = false
    try {
      const { data } = await notificationsApi.getPreferences()
      globalSwitches.value = { in_app: true, email: true, ...data.global }
      sections.value = Array.isArray(data.sections) ? data.sections : []
      sidebarDays.value = clampSidebarActivityDays(data.sidebar_activity_days ?? SIDEBAR_ACTIVITY_DAYS_DEFAULT)
      applyInboxSidebarActivityDays(sidebarDays.value)
      archiveDays.value = clampAutoArchiveDays(data.auto_archive_days ?? AUTO_ARCHIVE_DEFAULT)
    } catch {
      loadError.value = true
      sections.value = []
    } finally {
      loading.value = false
    }
  }

  function change(key, target, field, value, addToPayload) {
    if (target[field] === value) return
    const previous = pending.get(key)?.previous ?? target[field]
    pending.set(key, { target, field, previous, value, addToPayload })
    target[field] = value
    clearTimeout(saveTimer)
    saveTimer = setTimeout(flush, SAVE_DEBOUNCE_MS)
  }

  async function flush() {
    clearTimeout(saveTimer)
    saveTimer = null
    if (saving.value || !pending.size) return

    const batch = pending
    pending = new Map()
    const payload = {}
    for (const { addToPayload, value } of batch.values()) addToPayload(payload, value)
    saving.value = true
    try {
      const { data } = await notificationsApi.patchPreferences(payload)
      for (const [key, change] of batch) {
        let saved = change.value
        if (key === 'sidebar_activity_days') {
          saved = clampSidebarActivityDays(data?.sidebar_activity_days ?? saved)
          applyInboxSidebarActivityDays(saved, { reload: true })
        } else if (key === 'auto_archive_days') {
          saved = clampAutoArchiveDays(data?.auto_archive_days ?? saved)
        }
        settle(key, change, saved)
      }
    } catch {
      for (const [key, change] of batch) settle(key, change, change.previous)
      onSaveError?.()
    } finally {
      saving.value = false
      if (!saveTimer && pending.size) void flush()
    }
  }

  // Следующий пакет должен откатываться к подтверждённому значению предыдущего.
  function settle(key, change, saved) {
    const next = pending.get(key)
    if (next) next.previous = saved
    else change.target[change.field] = saved
  }

  function toggleEvent({ sourceModule, eventKey, channel, enabled }) {
    const section = sections.value.find(item => item.module === sourceModule)
    for (const category of section?.categories || []) {
      const event = category.events?.find(item => item.event_key === eventKey)
      const state = event?.channels?.[channel]
      if (!state) continue
      if (!channelEditable(state, globalSwitches.value[channel])) return
      change(JSON.stringify([sourceModule, eventKey, channel]), state, 'enabled', enabled, (payload, value) => {
        payload.items ??= []
        payload.items.push({ source_module: sourceModule, event_key: eventKey, channel, enabled: value })
      })
      return
    }
  }

  function toggleGlobal(channel, enabled) {
    change('global.' + channel, globalSwitches.value, channel, enabled, (payload, value) => {
      payload.global ??= {}
      payload.global[channel] = value
    })
  }

  function daysModel(key, target, normalize) {
    return computed({
      get: () => target.value,
      set: days => change(key, target, 'value', normalize(days), (payload, value) => {
        payload[key] = value
      }),
    })
  }

  onScopeDispose(flush)

  return {
    loading, saving, loadError, globalSwitches, sections, load, toggleEvent, toggleGlobal,
    sidebarActivityDays: daysModel('sidebar_activity_days', sidebarDays, clampSidebarActivityDays),
    autoArchiveDays: daysModel('auto_archive_days', archiveDays, clampAutoArchiveDays),
  }
}
