import { computed, ref } from 'vue'
import { applyProfileApiErrors, buildUserProfilePayload } from '@/core/cms/adp/js/userProfileForm.js'
import { validateAdminProfileData } from '@/core/cms/adp/admin/js/adminUserService.js'

export function useAdminUserForm(fields, extraFields = []) {
  const formFields = [...fields, ...extraFields]
  const profile = ref({})
  const roleId = ref(null)
  const groupIds = ref([])
  const errors = ref({})

  function resetForm(data = {}, user = null) {
    profile.value = data
    roleId.value = user?.role?.id ?? null
    groupIds.value = user?.role_groups?.map(group => group.id) || []
    errors.value = {}
  }

  const profilePayload = computed(() => buildUserProfilePayload(profile.value, fields))
  const rolePayload = computed(() => roleId.value ? {
    role_id: Number(roleId.value),
    role_group_ids: groupIds.value.map(Number),
  } : null)

  function validateForm(extraErrors = {}) {
    const validation = validateAdminProfileData(profilePayload.value)
    errors.value = { ...validation.errors, ...extraErrors }
    return Object.keys(errors.value).length === 0
  }

  function applyErrors(error) {
    if (error.response?.data?.error) return false
    return applyProfileApiErrors(error, errors, formFields)
  }

  return { profile, roleId, groupIds, errors, profilePayload, rolePayload, resetForm, validateForm, applyErrors }
}
