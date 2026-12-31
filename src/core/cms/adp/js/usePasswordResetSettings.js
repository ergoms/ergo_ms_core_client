import { computed } from 'vue'
import { usePasswordResetState } from './passwordResetSettings.js'

export function usePasswordResetSettings() {
  const { settings, ready } = usePasswordResetState()
  const showForgotPasswordLink = computed(() => settings.value?.password_reset_available === true)
  const passwordResetDisabled = computed(() => !showForgotPasswordLink.value)
  return { settings, ready, showForgotPasswordLink, passwordResetDisabled }
}
