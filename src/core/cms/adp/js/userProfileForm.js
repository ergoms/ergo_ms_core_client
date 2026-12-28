import { BIO_MAX_LENGTH, profileService } from '@/core/cms/js/profileService.js'

export const USER_PROFILE_MAIN_FIELDS = ['email', 'last_name', 'first_name', 'middle_name']
export const USER_PROFILE_FIO_FIELDS = ['last_name', 'first_name', 'middle_name']
export const USER_PROFILE_IDENTITY_FIELDS = [...USER_PROFILE_MAIN_FIELDS, 'phone']
export const USER_PROFILE_ADDITIONAL_FIELDS = ['phone', 'birth_date', 'gender', 'bio']
export const USER_PROFILE_SELF_EDITABLE_ADDITIONAL_FIELDS = ['birth_date', 'gender', 'bio']
export const USER_PROFILE_ALL_FIELDS = [
  ...USER_PROFILE_MAIN_FIELDS,
  ...USER_PROFILE_ADDITIONAL_FIELDS,
]

export { BIO_MAX_LENGTH }

export function normalizeEmptyString(value) {
  return value === ' ' ? '' : (value ?? '')
}

export function mapUserProfileToFormData(source) {
  if (!source) return {}

  const profile = source.adp_profile || {}

  return {
    email: source.email || '',
    first_name: normalizeEmptyString(source.first_name ?? source.firstName),
    last_name: normalizeEmptyString(source.last_name ?? source.lastName),
    middle_name: normalizeEmptyString(source.middle_name ?? source.middleName),
    phone: normalizeEmptyString(profile.phone ?? source.phone),
    birth_date: profile.birth_date || source.birth_date || '',
    gender: profile.gender || source.gender || '',
    bio: profile.bio ?? source.bio ?? '',
  }
}

export function buildUserProfilePayload(formData, fields = USER_PROFILE_ALL_FIELDS) {
  return Object.fromEntries(
    fields.map((field) => {
      const raw = formData?.[field]
      if (typeof raw === 'string') {
        return [field, raw.trim()]
      }
      return [field, raw ?? '']
    }),
  )
}

export function validateUserProfileData(data) {
  return profileService.validateProfileData(data)
}

export function applyProfileApiErrors(error, errorsRef, fields = null) {
  const payload = error?.response?.data ?? error?.errors
  if (payload && typeof payload === 'object' && !Array.isArray(payload)) {
    const messages = Object.entries(payload).filter(([field]) => !fields || fields.includes(field))
      .map(([field, value]) => [field, Array.isArray(value) ? value.join(' ') : value])
    if (!messages.length) return false
    errorsRef.value = { ...errorsRef.value, ...Object.fromEntries(messages) }
    return true
  }
  return false
}
