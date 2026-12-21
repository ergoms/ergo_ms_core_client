import { apiClient } from '@/js/api/manager.js'
import { mediaApiClient } from '@/js/api/media-api-client.js'
import { buildMediaUploadOptions } from '@/js/mediaUploadLimits.js'
import { cmsEndpoints as endpoints } from '@/core/cms/js/endpoints.js'
import { invalidateUserPublicInfoByRef } from '@/js/userAvatar.js'
import {
  mapUserProfileToFormData,
  validateUserProfileData,
} from '@/core/cms/adp/js/userProfileForm.js'

export const mapAdminUserToFormData = mapUserProfileToFormData

export async function fetchAdminUser(userRef) {
  const response = await apiClient.get(endpoints.cms.adminUserDetail(userRef), {}, true)
  return response.data
}

export async function updateAdminUser(userRef, data) {
  const response = await apiClient.put(endpoints.cms.adminUserDetail(userRef), data, true)
  return response.data
}

export async function deleteAdminUser(userRef) {
  await apiClient.delete(endpoints.cms.adminUserDetail(userRef), {}, true)
}

export async function uploadAdminUserAvatar(userRef, file) {
  const uploadResult = await mediaApiClient.upload(
    file,
    buildMediaUploadOptions({
      targetDir: 'avatars/',
      allowedTypes: ['png', 'jpg', 'jpeg', 'gif', 'webp'],
      feature: 'avatar',
    }),
  )
  const response = await apiClient.post(
    endpoints.cms.adminUserAvatar(userRef),
    { image_path: uploadResult.path },
    true,
  )
  invalidateUserPublicInfoByRef(userRef)
  return response.data
}

export async function deleteAdminUserAvatar(userRef) {
  await apiClient.delete(endpoints.cms.adminUserAvatar(userRef), {}, true)
  invalidateUserPublicInfoByRef(userRef)
}

export function validateAdminProfileData(data) {
  return validateUserProfileData(data)
}

export async function fetchAdminUserTarget(target) {
  const response = await apiClient.get(endpoints.cms.adminUserTarget(target), {}, true)
  return response.data
}

export async function createAdminUser(data, target = null) {
  const url = target ? endpoints.cms.adminUserTarget(target) : endpoints.cms.adminUsers
  const response = await apiClient.post(url, data, true)
  return response.data
}

export async function resetAdminUserPassword(userRef, payload = {}) {
  const response = await apiClient.post(endpoints.cms.adminUserResetPassword(userRef), payload, true)
  return response.data
}

export async function setAdminUserStatus(userRef, isActive) {
  const response = await apiClient.post(
    endpoints.cms.adminUserStatus(userRef),
    { is_active: Boolean(isActive) },
    true,
  )
  return response.data
}

export async function fetchAdminUserDevices(userRef) {
  const response = await apiClient.get(endpoints.cms.adminUserDevices(userRef), {}, true)
  return response.data
}

export async function revokeAdminUserDevice(userRef, deviceId) {
  const response = await apiClient.delete(
    endpoints.cms.adminUserDeviceDetail(userRef, deviceId),
    {},
    true,
  )
  return response.data
}

export async function revokeAdminUserSessions(userRef) {
  const response = await apiClient.post(endpoints.cms.adminUserRevokeSessions(userRef), {}, true)
  return response.data
}
