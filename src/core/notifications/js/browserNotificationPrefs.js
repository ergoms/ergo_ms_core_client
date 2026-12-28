import { accountStorageKey } from '@/core/cms/js/tokenStorage.js'

export const BROWSER_NOTIFICATION_PREFS = {
  enabled: 'ergo-browser-notifications-enabled',
  privacy: 'ergo-browser-notifications-private',
  sound: 'ergo-browser-notifications-sound',
}

export const BROWSER_NOTIFICATION_PREFS_CHANGED = 'ergo:browser-notification-prefs'
const memory = new Map()

export function readBrowserNotificationPref(pref, fallback = false) {
  const key = accountStorageKey(pref)
  if (!key) return fallback
  if (memory.has(key)) return memory.get(key)
  try {
    const value = window.localStorage.getItem(key)
    if (value === null && pref === BROWSER_NOTIFICATION_PREFS.sound) {
      return window.localStorage.getItem(pref) !== 'false'
    }
    return value === null ? fallback : value === 'true'
  } catch {
    return fallback
  }
}

export function browserNotificationSettings() {
  const { enabled, privacy, sound } = BROWSER_NOTIFICATION_PREFS
  return {
    enabled: readBrowserNotificationPref(enabled, false),
    privacy: readBrowserNotificationPref(privacy, true),
    sound: readBrowserNotificationPref(sound, true),
  }
}

export function writeBrowserNotificationPref(pref, enabled) {
  const key = accountStorageKey(pref)
  if (!key) return
  const value = Boolean(enabled)
  try {
    window.localStorage.setItem(key, String(value))
    memory.delete(key)
  } catch {
    memory.set(key, value)
  }
  window.dispatchEvent(new CustomEvent(BROWSER_NOTIFICATION_PREFS_CHANGED, { detail: { key, value } }))
}

export function browserPermission() {
  return window.Notification?.permission ?? 'unsupported'
}

// Разрешение запрашивает только кнопка в настройках. Входящие события не открывают диалог.
export function showSystemNotification({ title, body, tag }, privateBody) {
  if (browserPermission() !== 'granted') return false
  const { enabled, privacy } = browserNotificationSettings()
  if (!enabled) return false
  try {
    const notification = new window.Notification(privacy ? 'ERGO MS' : title || 'ERGO MS', {
      body: privacy ? privateBody : body,
      tag,
      silent: true,
    })
    setTimeout(() => notification.close(), 5000)
    return true
  } catch {
    // Некоторые мобильные браузеры поддерживают уведомления только через Service Worker.
    return false
  }
}
