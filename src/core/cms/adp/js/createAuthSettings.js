import { computed, shallowRef } from 'vue'
import { apiClient } from '@/js/api/manager'

export function createAuthSettings(endpoint, defaults, normalize) {
  const settings = shallowRef(null)
  const ready = computed(() => settings.value !== null)
  let pending = null

  async function fetchSettings(force = false) {
    if (!force && settings.value) return settings.value
    if (!force && pending) return pending

    // Запоздалый ответ не должен перезаписать результат принудительного обновления.
    const request = apiClient.get(endpoint, {}, false)
      .then(response => normalize(response.data))
      .catch(() => settings.value ?? { ...defaults })
    pending = request
    const result = await request
    if (pending === request) {
      settings.value = result
      pending = null
    }
    return result
  }

  function useSettings() {
    void fetchSettings()
    return { settings, ready }
  }

  return { fetchSettings, getSettings: () => settings.value, useSettings }
}
