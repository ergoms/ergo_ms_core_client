import { createAuthSettings } from './createAuthSettings.js'
import { apiClient } from '@/js/api/manager'
import { cmsEndpoints } from '@/core/cms/js/endpoints'

const DEFAULT_SETTINGS = Object.freeze({
  mode: 'closed',
  registration_enabled: false,
  invitation_required: false,
})

function normalizeSettings(data) {
  if (!data || typeof data.mode !== 'string') {
    return { ...DEFAULT_SETTINGS }
  }
  return {
    mode: data.mode,
    registration_enabled: Boolean(data.registration_enabled),
    invitation_required: Boolean(data.invitation_required),
  }
}

export const {
  getSettings: getRegistrationSettingsSync,
  fetchSettings: fetchRegistrationSettings,
  useSettings: useRegistrationState,
} = createAuthSettings(cmsEndpoints.auth.registrationSettings, DEFAULT_SETTINGS, normalizeSettings)

export const preloadRegistrationSettings = () => fetchRegistrationSettings()

export function isOpenRegistrationMode(settings) {
  return settings?.mode === 'open'
}

export async function validateInvitationToken(token) {
  const response = await apiClient.post(
    cmsEndpoints.auth.validateInvitation,
    { token },
    false,
  )
  return response.data
}
