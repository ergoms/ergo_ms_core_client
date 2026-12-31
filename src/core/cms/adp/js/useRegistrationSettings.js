import { computed } from 'vue'
import { useRegistrationState, isOpenRegistrationMode } from './registrationSettings.js'

export function useRegistrationSettings() {
  const { settings, ready } = useRegistrationState()
  const showRegisterLink = computed(() => isOpenRegistrationMode(settings.value))
  return { settings, ready, showRegisterLink }
}
