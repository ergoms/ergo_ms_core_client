import { createAuthSettings } from './createAuthSettings.js'
import { cmsEndpoints } from '@/core/cms/js/endpoints'

// При неизвестном состоянии не показываем ссылку (как у регистрации: fail-closed).
const DEFAULT_SETTINGS = Object.freeze({
  password_reset_enabled: false,
  email_delivery_ready: false,
  password_reset_available: false,
})

function normalizeSettings(data) {
  if (!data || typeof data.password_reset_enabled !== 'boolean') {
    return { ...DEFAULT_SETTINGS }
  }
  const enabled = Boolean(data.password_reset_enabled)
  const emailReady = data.email_delivery_ready === true
  const available = typeof data.password_reset_available === 'boolean'
    ? Boolean(data.password_reset_available)
    : enabled && emailReady
  return {
    password_reset_enabled: enabled,
    email_delivery_ready: emailReady,
    password_reset_available: available,
  }
}

export const {
  getSettings: getPasswordResetSettingsSync,
  fetchSettings: fetchPasswordResetSettings,
  useSettings: usePasswordResetState,
} = createAuthSettings(cmsEndpoints.auth.passwordResetSettings, DEFAULT_SETTINGS, normalizeSettings)

export const preloadPasswordResetSettings = () => fetchPasswordResetSettings()
