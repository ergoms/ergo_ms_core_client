import { computed } from 'vue'
import { getSessionClaim } from '@/core/cms/js/tokenStorage.js'

export const EXTERNAL_LINKS_CHANGE_EVENT = 'ergo:external-links-change'

export const externalLinkSettingsKey = computed(() => {
  const publicId = getSessionClaim('user_public_id')
  return publicId ? `ergo:external-links:${publicId}` : null
})

export function readExternalLinkPreferences() {
  const key = externalLinkSettingsKey.value
  const defaults = { enabled: true, hosts: [] }
  if (!key) return defaults

  try {
    const saved = JSON.parse(localStorage.getItem(key))
    if (typeof saved?.enabled !== 'boolean' || !Array.isArray(saved.hosts)
      || !saved.hosts.every((host) => typeof host === 'string')) {
      return defaults
    }
    return { enabled: saved.enabled, hosts: saved.hosts }
  } catch {
    return defaults
  }
}

export function updateExternalLinkPreferences(changes) {
  const key = externalLinkSettingsKey.value
  if (!key) return false
  try {
    const next = { ...readExternalLinkPreferences(), ...changes }
    localStorage.setItem(key, JSON.stringify(next))
    // Событие storage приходит только в другие вкладки.
    window.dispatchEvent(new Event(EXTERNAL_LINKS_CHANGE_EVENT))
    return true
  } catch {
    return false
  }
}
