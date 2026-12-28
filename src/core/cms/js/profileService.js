import { apiClient } from '../../../js/api/manager'
import { cmsEndpoints as endpoints } from '@/core/cms/js/endpoints.js'
import { formatDateTime, getRelativeTime, systemParts } from '@/js/utils/timeUtils.js'
import { tGlobal } from '@/i18n/index.js'
import { getDefaultLocale } from '@/i18n/supportedLocales.js'

const BIRTH_DATE_PATTERN = /^(\d{4})-(\d{2})-(\d{2})$/

function validateBirthDate(value) {
  const match = BIRTH_DATE_PATTERN.exec(String(value).trim())
  if (!match) {
    return tGlobal('settings.profile.birthDateInvalid')
  }

  const year = Number(match[1])
  const month = Number(match[2])
  const day = Number(match[3])
  const parsed = new Date(year, month - 1, day)
  const isRealDay = parsed.getFullYear() === year
    && parsed.getMonth() === month - 1
    && parsed.getDate() === day
  if (!isRealDay) {
    return tGlobal('settings.profile.birthDateInvalid')
  }
  if (year < 1900) {
    return tGlobal('settings.profile.birthDateTooEarly')
  }

  const today = systemParts(new Date())
  const birthKey = year * 10000 + month * 100 + day
  const todayKey = today.year * 10000 + today.month * 100 + today.day
  if (birthKey > todayKey) {
    return tGlobal('settings.profile.birthDateFuture')
  }
  return ''
}

export const BIO_MAX_LENGTH = 500

export const profileService = {
  async getProfile() {
    return (await apiClient.get(endpoints.auth.profile)).data
  },

  async updateProfile(profileData) {
    return (await apiClient.put(endpoints.auth.profile, profileData)).data
  },

  async changePassword(passwordData) {
    return (await apiClient.post(endpoints.auth.changePassword, passwordData)).data
  },

  async getDevices() {
    return (await apiClient.get(endpoints.auth.devices)).data
  },

  async deleteDevice(deviceId) {
    return (await apiClient.delete(endpoints.auth.deleteDevice(deviceId))).data
  },

  // Форматирование данных профиля для отображения
  formatProfileData(profileData) {
    if (!profileData) return null

    const user = profileData
    const profile = profileData.adp_profile || {}

    return {
      // Основная информация
      // id не включаем, так как он доступен через userStore.user.id (загружается через меню)
      username: user.username,
      email: user.email,
      firstName: user.first_name || '',
      lastName: user.last_name || '',
      middleName: user.middle_name || '',
      fullName: (() => {
        // Собираем полное имя из отдельных полей («Фамилия Имя Отчество»)
        const firstName = user.first_name?.trim() || ''
        const middleName = user.middle_name?.trim() || ''
        const lastName = user.last_name?.trim() || ''
        const nameParts = [lastName, firstName, middleName].filter(part => part && part.trim())
        return nameParts.length > 0 ? nameParts.join(' ') : user.username
      })(),
      isActive: user.is_active,
      dateJoined: user.date_joined,

      // Профиль пользователя
      phone: profile.phone || '',
      birth_date: profile.birth_date || '',
      gender: profile.gender || '',
      bio: profile.bio || '',
      language: profile.language || getDefaultLocale(),
      timezone: profile.timezone || 'Europe/Moscow',

      // Метаданные
      createdAt: profile.created_at
    }
  },

  // Форматирование данных устройства
  formatDeviceData(device) {
    if (!device) return null

    const location = device.location || ''
    const browser = device.browser || 'Неизвестно'
    const os = device.os || 'Неизвестно'
    const deviceTypeDisplay = device.device_type_display || device.device_name || 'Устройство'

    return {
      id: device.id,
      deviceType: device.device_type,
      deviceTypeDisplay,
      deviceName: device.device_name,
      browser,
      os,
      ipAddress: device.ip_address,
      city: device.city || '',
      country: device.country || '',
      location,
      isActive: device.is_active,
      isCurrent: Boolean(device.is_current),
      lastActivity: device.last_activity,
      createdAt: device.created_at,
      deviceIcon: this.getDeviceIcon(device.device_type),
      formattedLastActivity: getRelativeTime(device.last_activity) || '—',
      formattedCreatedAt: formatDateTime(device.created_at) || '—',
      subtitle: [deviceTypeDisplay, browser, os !== 'Неизвестно' ? os : null]
        .filter(Boolean)
        .join(', '),
      locationLine: location || null,
    }
  },

  // Получить иконку для типа устройства
  getDeviceIcon(deviceType) {
    const iconMap = {
      'desktop': 'Monitor',
      'laptop': 'Laptop',
      'mobile': 'Smartphone',
      'tablet': 'Tablet'
    }
    return iconMap[deviceType] || 'Globe'
  },

  // Валидация данных профиля
  validateProfileData(profileData) {
    const errors = {}

    // Проверка email
    if (profileData.email && !/\S+@\S+\.\S+/.test(profileData.email)) {
      errors.email = tGlobal('settings.profile.emailInvalid')
    }

    // Проверка телефона
    if (profileData.phone && !/^[+]?[\d\s().-]{7,20}$/.test(String(profileData.phone).replace(/\s/g, ''))) {
      errors.phone = tGlobal('settings.profile.phoneInvalid')
    }

    // Проверка био
    if (profileData.bio && profileData.bio.length > BIO_MAX_LENGTH) {
      errors.bio = tGlobal('settings.profile.bioTooLong', { limit: BIO_MAX_LENGTH })
    }

    if (profileData.birth_date) {
      const birthDateError = validateBirthDate(profileData.birth_date)
      if (birthDateError) {
        errors.birth_date = birthDateError
      }
    }

    return {
      isValid: Object.keys(errors).length === 0,
      errors
    }
  }
}

// Композиция для использования в Vue компонентах
export function useProfile() {
  return {
    profileService,
    getProfile: () => profileService.getProfile(),
    updateProfile: (data) => profileService.updateProfile(data),
    changePassword: (data) => profileService.changePassword(data),
    getDevices: () => profileService.getDevices(),
    deleteDevice: (id) => profileService.deleteDevice(id),
    formatProfileData: (data) => profileService.formatProfileData(data),
    formatDeviceData: (data) => profileService.formatDeviceData(data),
    validateProfileData: (data) => profileService.validateProfileData(data)
  }
} 